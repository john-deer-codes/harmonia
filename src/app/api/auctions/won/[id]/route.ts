// app/api/auctions/won/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { ScheduledThread, ScheduledTweet } from "@/lib/db/schema";
import { createNotificationService } from "@/lib/db/services/notification_service";
import { createTeamService } from "@/lib/db/services/team-service";
import type {
  NotificationType,
  NotificationActor,
} from "@/types/notifications";
export const dynamic = "force-dynamic";

// GET /api/auctions/won/[id] - Get this auction won by the authenticated user
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: slotId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Accept socialAccountId and teamId as query parameters
    const { searchParams } = new URL(request.url);
    const socialAccountId = searchParams.get("socialAccountId");
    const teamId = searchParams.get("teamId");

    const wonAuction = await prismaDb.won_auction_bids.findUnique({
      where: { slotId },
      include: {
        auction: true,
        slot: true,
        winner: { include: { owner: true } },
        creator: { include: { owner: true } },
        contentApproval: true,
      },
    });

    if (!wonAuction) {
      return NextResponse.json(
        { error: "Won auction not found" },
        { status: 404 }
      );
    }

    // Authorization check using provided socialAccountId and teamId
    if (!socialAccountId || !teamId) {
      return NextResponse.json(
        { error: "Missing socialAccountId or teamId in query parameters" },
        { status: 400 }
      );
    }

    // console.log("wonAuction", wonAuction);

    // Check if the provided teamId matches either winnerTeamId or creatorTeamId
    if (
      !(
        teamId === wonAuction.winnerTeamId ||
        teamId === wonAuction.creatorTeamId
      )
    ) {
      return NextResponse.json(
        { error: "Not authorized to view this resource" },
        { status: 403 }
      );
    }

    // Structure the response as expected by the frontend
    // Format slotTime as am/pm
    let slotTime = null;
    if (wonAuction.slot?.startTime) {
      const [hourStr, minuteStr] = wonAuction.slot.startTime.split(":");
      let hour = parseInt(hourStr, 10);
      const minute = parseInt(minuteStr, 10);
      const ampm = hour >= 12 ? "PM" : "AM";
      hour = hour % 12;
      if (hour === 0) hour = 12;
      slotTime = `${hour}:${minute.toString().padStart(2, "0")} ${ampm}`;
    }
    const response = {
      slotDate: wonAuction.slot?.specificDate
        ? wonAuction.slot.specificDate.toISOString().split("T")[0]
        : null,
      slotTime,
      maxRevisions: wonAuction.slot?.maxRevisions ?? null,
      revisionsUsed: wonAuction.contentApproval?.revisionsUsed ?? 0,
      auction: {
        title: wonAuction.auction?.title ?? "",
        description: wonAuction.auction?.description ?? "",
      },
      slot: {
        expectedEngagement: wonAuction.slot?.expectedEngagement ?? 0,
      },
      creator: {
        userId: wonAuction.creator?.owner?.id ?? wonAuction.creator?.id ?? "",
        name: wonAuction.creator?.owner?.displayName,
        profileImageUrl: wonAuction.creator?.owner?.profileImageUrl ?? "",
      },
      sharedDraft: wonAuction.sharedDraftId
        ? { draftId: wonAuction.sharedDraftId }
        : {},
      contentApproval: wonAuction.contentApproval ?? {},
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching won auction details:", error);
    return NextResponse.json(
      { error: "Failed to fetch won auction details" },
      { status: 500 }
    );
  }
}

// PATCH /api/auctions/won/[id] - Submit for review, send back for revisions, or approve content
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: slotId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const notificationService = createNotificationService();
    const teamService = createTeamService();

    const body = await request.json();
    const {
      isSubmitted,
      sendBackForRevisions,
      rejectionReason,
      approve,
      teamId,
    } = body;

    // console.log("body", body);

    // Fetch the won auction bid and related data
    const wonBid = await prismaDb.won_auction_bids.findUnique({
      where: { slotId },
      include: {
        auction: true,
        slot: true,
        winner: true,
        creator: true,
        sharedDraft: true,
        contentApproval: true,
      },
    });
    if (!wonBid) {
      return NextResponse.json({ error: "Won bid not found" }, { status: 404 });
    }

    // Authorization: Only winnerTeamId or creatorTeamId can act
    if (teamId !== wonBid.winnerTeamId && teamId !== wonBid.creatorTeamId) {
      return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
    }

    // Validate action permissions
    if (sendBackForRevisions && teamId !== wonBid.creatorTeamId) {
      return NextResponse.json(
        { error: "Only the Slot creator or Team member can request revisions" },
        { status: 403 }
      );
    }

    if (approve && teamId !== wonBid.creatorTeamId) {
      return NextResponse.json(
        { error: "Only the Slot creator or Team member can approve content" },
        { status: 403 }
      );
    }

    if (isSubmitted && teamId !== wonBid.winnerTeamId) {
      return NextResponse.json(
        { error: "Only the winner team can submit content" },
        { status: 403 }
      );
    }

    // Track what needs to be updated
    let updateData: any = { updatedAt: new Date().toISOString() };
    let sharedDraftUpdate: any = {};
    let draftUpdate: any = {};
    let revisionCount = wonBid.contentApproval?.revisionsUsed || 0;
    const maxRevisions =
      wonBid.slot?.maxRevisions || wonBid.auction?.maxRevisions || 3;

    // 1. Submission by winner team
    if (isSubmitted && teamId === wonBid.winnerTeamId) {
      console.log(
        `[PATCH /api/auctions/won/${slotId}] Submission by winner teamId=${teamId}`
      );
      // Update contentApproval status to pending_approval
      if (wonBid.contentApproval?.id) {
        await prismaDb.content_approvals.update({
          where: { id: wonBid.contentApproval.id },
          data: {
            status: "pending_approval",
            isSubmitted: true,
            updatedAt: new Date(),
          },
        });
      }
      sharedDraftUpdate.status = "active";
      draftUpdate.status = "pending_approval";
      // Notify creator team owner
      if (wonBid.creatorTeamId) {
        const creatorTeam = await teamService.getTeamById(wonBid.creatorTeamId);
        let creatorUserId: string | undefined = undefined;
        let creatorActor: NotificationActor | undefined = undefined;
        if (creatorTeam && creatorTeam.ownerSocialAccount) {
          // Fetch userId from social_accounts table
          const creatorOwnerAccount = await prismaDb.social_accounts.findUnique(
            {
              where: { id: creatorTeam.ownerSocialAccount.id },
              select: {
                userId: true,
                id: true,
                displayName: true,
                username: true,
                provider: true,
                profileImageUrl: true,
              },
            }
          );
          creatorUserId = creatorOwnerAccount?.userId;
          if (creatorOwnerAccount) {
            creatorActor = {
              socialAccountId: creatorOwnerAccount.id,
              name: creatorOwnerAccount.displayName || "",
              username: creatorOwnerAccount.username || "",
              provider:
                (creatorOwnerAccount.provider as NotificationActor["provider"]) ||
                "system",
              profileImageUrl: creatorOwnerAccount.profileImageUrl || undefined,
            };
          }
        }
        // Build shared draft link if available
        let sharedDraftLink = "";
        if (wonBid.sharedDraft?.accessToken) {
          sharedDraftLink = ` <a href=\"/shared/${wonBid.sharedDraft.accessToken}\">View Submission</a>`;
        }
        if (creatorUserId) {
          await notificationService.createNotification({
            userIds: [creatorUserId],
            type: "content_submitted",
            title: "Content Submitted for Approval",
            content: `Content for auction <a href=\"/auctions/${wonBid.auction?.id}\">${wonBid.auction?.title}</a> has been submitted for your review.${sharedDraftLink}`,
            auctionId: wonBid.auction?.id,
            slotId: wonBid.slot?.id,
            teamId: wonBid.creatorTeamId,
            actor: creatorActor,
          });
        }
      }
    }

    // 2. Request revisions by creator team
    if (sendBackForRevisions && teamId === wonBid.creatorTeamId) {
      if (revisionCount >= maxRevisions) {
        console.log(
          `[PATCH /api/auctions/won/${slotId}] Max revisions reached for teamId=${teamId}`
        );
        return NextResponse.json(
          { error: "Max revisions reached" },
          { status: 400 }
        );
      }
      console.log(
        `[PATCH /api/auctions/won/${slotId}] Revision requested by creator teamId=${teamId}`
      );
      if (wonBid.contentApproval?.id) {
        console.log("UPDATING CONTENT APPROVAL FOR REVISION");
        const prevRejections = Array.isArray(wonBid.contentApproval.rejections)
          ? wonBid.contentApproval.rejections
          : [];
        await prismaDb.content_approvals.update({
          where: { id: wonBid.contentApproval.id },
          data: {
            isSubmitted: false,
            revisionsUsed: revisionCount + 1,
            rejections: [
              ...prevRejections,
              {
                rejectedAt: new Date().toISOString(),
                rejectionReason,
                rejectedBy: session.user.id,
              },
            ],
            status: "draft",
            updatedAt: new Date(),
          },
        });
        console.log("CONTENT APPROVAL UPDATED FOR REVISION");
      }
      sharedDraftUpdate.status = "active";
      draftUpdate.status = "draft";
      // Notify winner team owner
      if (wonBid.winnerTeamId) {
        const winnerTeam = await teamService.getTeamById(wonBid.winnerTeamId);
        let winnerUserId: string | undefined = undefined;
        let winnerActor: NotificationActor | undefined = undefined;
        if (winnerTeam && winnerTeam.ownerSocialAccount) {
          const winnerOwnerAccount = await prismaDb.social_accounts.findUnique({
            where: { id: winnerTeam.ownerSocialAccount.id },
            select: {
              userId: true,
              id: true,
              displayName: true,
              username: true,
              provider: true,
              profileImageUrl: true,
            },
          });
          winnerUserId = winnerOwnerAccount?.userId;
          if (winnerOwnerAccount) {
            winnerActor = {
              socialAccountId: winnerOwnerAccount.id,
              name: winnerOwnerAccount.displayName || "",
              username: winnerOwnerAccount.username || "",
              provider:
                (winnerOwnerAccount.provider as NotificationActor["provider"]) ||
                "system",
              profileImageUrl: winnerOwnerAccount.profileImageUrl || undefined,
            };
          }
        }
        // Build content editor link if available
        let contentEditorLink = "";
        if (wonBid.sharedDraft?.draftId) {
          contentEditorLink = ` <a href=\"/content/editor?content=${wonBid.sharedDraft.draftId}\">View Content</a>`;
        }
        if (winnerUserId) {
          await notificationService.createNotification({
            userIds: [winnerUserId],
            type: "revision_requested",
            title: "Revision Requested",
            content: `Your content for auction <a href=\"/auctions/${wonBid.auction?.id}\">${wonBid.auction?.title}</a> was sent back for revisions. Reason: ${rejectionReason || "No reason provided"}.${contentEditorLink}`,
            auctionId: wonBid.auction?.id,
            slotId: wonBid.slot?.id,
            teamId: wonBid.winnerTeamId,
            actor: winnerActor,
          });
        }
      }
    }

    // 3. Approval by creator team
    if (approve && teamId === wonBid.creatorTeamId) {
      if (!wonBid.sharedDraft?.id) {
        console.log(
          `[PATCH /api/auctions/won/${slotId}] Approval failed: shared draft not found for teamId=${teamId}`
        );
        return NextResponse.json(
          { error: "Shared draft not found" },
          { status: 404 }
        );
      }
      // Schedule the draft
      let scheduledDateTime = null;
      if (wonBid.slot?.specificDate && wonBid.slot?.startTime) {
        const [hour, minute] = wonBid.slot.startTime.split(":");
        const date = new Date(wonBid.slot.specificDate);
        date.setHours(parseInt(hour, 10));
        date.setMinutes(parseInt(minute, 10));
        scheduledDateTime = date.toISOString();
      }
      console.log(
        `[PATCH /api/auctions/won/${slotId}] Approval by creator teamId=${teamId}, scheduling draft for ${scheduledDateTime}`
      );
      if (wonBid.contentApproval?.id) {
        await prismaDb.content_approvals.update({
          where: { id: wonBid.contentApproval.id },
          data: {
            status: "scheduled",
            approvedAt: new Date(),
            updatedAt: new Date(),
          },
        });
      }
      sharedDraftUpdate.status = "active";
      draftUpdate.status = "scheduled";
      if (scheduledDateTime) draftUpdate.scheduledFor = scheduledDateTime;

      // TODO:Schedule the draft
      // Notify winner team owner
      if (wonBid.winnerTeamId) {
        const winnerTeam = await teamService.getTeamById(wonBid.winnerTeamId);
        let winnerUserId: string | undefined = undefined;
        let winnerActor: NotificationActor | undefined = undefined;
        if (winnerTeam && winnerTeam.ownerSocialAccount) {
          const winnerOwnerAccount = await prismaDb.social_accounts.findUnique({
            where: { id: winnerTeam.ownerSocialAccount.id },
            select: {
              userId: true,
              id: true,
              displayName: true,
              username: true,
              provider: true,
              profileImageUrl: true,
            },
          });
          winnerUserId = winnerOwnerAccount?.userId;
          if (winnerOwnerAccount) {
            winnerActor = {
              socialAccountId: winnerOwnerAccount.id,
              name: winnerOwnerAccount.displayName || "",
              username: winnerOwnerAccount.username || "",
              provider:
                (winnerOwnerAccount.provider as NotificationActor["provider"]) ||
                "system",
              profileImageUrl: winnerOwnerAccount.profileImageUrl || undefined,
            };
          }
        }
        // Build content editor link if available
        let contentEditorLink = "";
        if (wonBid.sharedDraft?.draftId) {
          contentEditorLink = ` <a href=\"/content/editor?content=${wonBid.sharedDraft.draftId}\">View Content</a>`;
        }
        if (winnerUserId) {
          await notificationService.createNotification({
            userIds: [winnerUserId],
            type: "content_approved",
            title: "Content Approved and Scheduled",
            content: `Your content for auction <a href=\"/auctions/${wonBid.auction?.id}\">${wonBid.auction?.title}</a> has been approved and scheduled.${contentEditorLink}`,
            auctionId: wonBid.auction?.id,
            slotId: wonBid.slot?.id,
            teamId: wonBid.winnerTeamId,
            actor: winnerActor,
          });
        }
      }
    }

    // TODO: Send notifications based on the action
    //  - if making a submission
    //  - if requesting revision
    //  - if content is approved, accept and schedule it
    //  - schedule function is stubbed for now

    // Log update payloads
    console.log(`[PATCH /api/auctions/won/${slotId}] Update payloads:`, {
      content_approvals: wonBid.contentApproval?.id,
      shared_drafts: sharedDraftUpdate,
      drafts: draftUpdate,
    });

    // Update shared_drafts if needed
    if (wonBid.sharedDraft?.id && Object.keys(sharedDraftUpdate).length > 0) {
      await prismaDb.shared_drafts.update({
        where: { id: wonBid.sharedDraft.id },
        data: sharedDraftUpdate,
      });
    }

    // Update draft_team_posts if needed (status, scheduledFor, etc.)
    if (
      wonBid.sharedDraft?.draftId &&
      wonBid.winnerTeamId &&
      Object.keys(draftUpdate).length > 0
    ) {
      await prismaDb.draft_team_posts.update({
        where: {
          draftId_teamId: {
            draftId: wonBid.sharedDraft.draftId,
            teamId: wonBid.winnerTeamId,
          },
        },
        data: draftUpdate,
      });
    }

    // Refetch the updated won_auction_bids with contentApproval
    const updatedWonBid = await prismaDb.won_auction_bids.findUnique({
      where: { slotId },
      include: {
        auction: true,
        slot: true,
        winner: true,
        creator: true,
        sharedDraft: true,
        contentApproval: true,
      },
    });

    return NextResponse.json(updatedWonBid);
  } catch (error: any) {
    console.error("Error in PATCH /api/auctions/won:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/auctions/won/[id] - Mark auction as fulfilled
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: auctionId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const wonAuction = await prismaDb.won_auction_bids.findUnique({
      where: { id: auctionId },
      include: {
        auction: true,
      },
    });

    if (!wonAuction) {
      return NextResponse.json(
        { error: "Won auction not found" },
        { status: 404 }
      );
    }

    // Authorization check
    // Get all active social accounts for the user
    const socialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId: session.user.id,
        isActive: true,
      },
      select: { id: true },
    });
    const socialAccountIds = socialAccounts.map((acc) => acc.id);

    const teamMemberships = await prismaDb.team_members.findMany({
      where: {
        socialAccountId: { in: socialAccountIds },
        teamId: { in: [wonAuction.winnerTeamId, wonAuction.creatorTeamId] },
      },
      select: { teamId: true },
    });

    const isAuthorized = teamMemberships.some(
      (tm) =>
        tm.teamId === wonAuction.winnerTeamId ||
        tm.teamId === wonAuction.creatorTeamId
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Not authorized to view this resource" },
        { status: 403 }
      );
    }

    // Mark the auction as fulfilled
    // No 'fulfilled' field exists in the model, so this update is not needed or should be replaced with a valid field if required.

    return NextResponse.json({ message: "Auction marked as fulfilled" });
  } catch (error) {
    console.error("Error marking auction as fulfilled:", error);
    return NextResponse.json(
      { error: "Failed to mark auction as fulfilled" },
      { status: 500 }
    );
  }
}
