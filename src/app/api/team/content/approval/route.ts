// /app/api/team/content/approval/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import {
  draftTweetsService,
  draftThreadsService,
  contentApprovalsService,
  teamInvitesService,
  sharedDraftsService,
  notificationService,
  userTokensService,
} from "@/lib/services";
import { nanoid } from "nanoid";
import { DraftStatus } from "@/types/tweet";

/**
 * POST - Submit content for team approval
 *
 * This endpoint allows team members to submit tweets or threads for review by team admins.
 * It creates an approval record and updates the content status to "pending_approval".
 */
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { type, id, teamId, contentHash } = body;

    // Validate required fields
    if (!type || !id || !teamId) {
      return NextResponse.json(
        { error: "Missing required fields: type, id, and teamId are required" },
        { status: 400 }
      );
    }

    // Verify the user is a member of this team
    const isMember = await teamInvitesService.getUserTeams(userData.userId);
    const belongsToTeam = isMember.some(
      (membership) => membership.teamId === teamId
    );

    if (!belongsToTeam) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Determine if it's a tweet or thread and fetch it
    let content;
    let threadData;
    // console.log("=========");
    // console.dir({ type, id, teamId, contentHash }, { depth: null });
    // console.log("=========");

    if (type === "tweet") {
      content = await draftTweetsService.getDraftTweet(id, userData.userId);

      console.log(" printing tweet to drafts in approval stage: ", content);
      if (!content) {
        return NextResponse.json({ error: "Tweet not found" }, { status: 404 });
      }
    } else if (type === "thread") {
      threadData = await draftThreadsService.getDraftThread(
        id,
        userData.userId
      );
      console.log(" printing thread to drafts in approval stage: ", threadData);
      if (!threadData) {
        return NextResponse.json(
          { error: "Thread not found" },
          { status: 404 }
        );
      }
      content = threadData.thread;
    } else {
      return NextResponse.json(
        { error: "Invalid content type" },
        { status: 400 }
      );
    }

    // Generate a content hash if not provided
    const finalContentHash = contentHash || nanoid();

    // Create approval record
    const approval = await contentApprovalsService.createApproval({
      contentType: type,
      contentId: id,
      blockchainId: finalContentHash,
      submittedAt: new Date().toISOString(),
      status: "pending_approval",
      requiredApprovals: 1, // Simplified to 1 required approval
      currentApprovals: 0,
      approvers: [],
      transactionSignature: body.transactionSignature || null,
    });

    // Update content status
    if (type === "tweet") {
      await draftTweetsService.submitTweetForApproval(
        id,
        userData.userId,
        approval.id
      );
    } else {
      await draftThreadsService.submitThreadForApproval(
        id,
        userData.userId,
        approval.id
      );
    }

    // Create or get existing shared draft for review
    let sharedDraft = await sharedDraftsService.getSharedDraftInfoByDraftId(id);
    let sharedDraftToken = sharedDraft?.accessToken;

    if (sharedDraft) {
      await sharedDraftsService.updateSharedDraftForApproval(
        sharedDraft.id,
        teamId,
        "pending_approval",
        false,
        "active"
      );
      sharedDraftToken = sharedDraft.accessToken;
    } else {
      // Create new shared draft (existing code)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 14);

      sharedDraftToken = nanoid(32);

      const newSharedDraft = {
        id: nanoid(),
        draftId: id,
        draftType: type,
        createdAt: new Date().toISOString(),
        expiresAt: expiresAt.toISOString(),
        canComment: true,
        status: "pending_approval" as DraftStatus,
        creatorId: userData.userId,
        accessToken: sharedDraftToken,
        shareState: "active" as const,
        authorName: userData.userData.name,
        authorHandle: userData.userData.username,
        authorProfileUrl: userData.userData.profile_image_url,
        teamId: teamId,
      };

      await sharedDraftsService.createSharedDraft(newSharedDraft);
    }

    // Send notification to team admin
    await notificationService.createNotification({
      userId: teamId, // Team admin's user ID
      type: "content_submitted",
      title: "Content Submitted for Approval",
      content: `<a href='/profile/${userData.userId}'>${userData.userData.name}</a> has submitted ${type === "tweet" ? "a tweet" : "a thread"} for your approval. <a href='/shared/${sharedDraftToken}'>Review the content</a>.`,
      sourceId: id,
      sourceType: "content",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: userData.userId,
      actorName: userData.userData.name,
      actorUsername: userData.userData.username,
      actorProfileUrl: userData.userData.profile_image_url || "",
      actorIsVerified: userData.userData.verified || false,
      teamId: teamId,
    });

    // Construct base URL for shared links
    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL ||
      `${req.nextUrl.protocol}//${req.nextUrl.host}`;

    // Return success response
    return NextResponse.json({
      success: true,
      status: "pending_approval",
      approvalId: approval.id,
      shareLink: `${baseUrl}/shared/${sharedDraftToken}`,
      sharedDraftToken: sharedDraftToken,
      teamId: teamId,
    });
  } catch (error) {
    console.error("Error submitting for approval:", error);
    return NextResponse.json(
      {
        error: "Failed to submit for approval",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

/**
 * GET - Fetch pending approvals
 *
 * Returns all content pending approval for a specific team.
 * Admin-only endpoint.
 */
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");

    if (!teamId) {
      return NextResponse.json(
        { error: "Team ID is required" },
        { status: 400 }
      );
    }

    // Verify the user is a team admin
    const isAdmin = await teamInvitesService.isTeamAdmin(
      teamId,
      userData.userId
    );

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only team admins can view pending content" },
        { status: 403 }
      );
    }

    // Get pending tweets and threads for the team
    const pendingTweets =
      await draftTweetsService.getTeamPendingApprovalTweets(teamId);
    const pendingThreads =
      await draftThreadsService.getTeamPendingApprovalThreads(teamId);

    // For each item, get the approval information and shared draft link if available
    const pendingTweetsWithMeta = await Promise.all(
      pendingTweets.map(async (tweet) => {
        const approval = await contentApprovalsService.getApprovalByContentId(
          tweet.id
        );
        const sharedDraft =
          await sharedDraftsService.getSharedDraftInfoByDraftId(tweet.id);

        // Construct base URL for shared links
        const baseUrl =
          process.env.NEXT_PUBLIC_BASE_URL ||
          `${req.nextUrl.protocol}//${req.nextUrl.host}`;

        return {
          ...tweet,
          approval,
          shareLink: sharedDraft
            ? `${baseUrl}/shared/${sharedDraft.accessToken}`
            : null,
        };
      })
    );

    const pendingThreadsWithMeta = await Promise.all(
      pendingThreads.map(async (threadData) => {
        const approval = await contentApprovalsService.getApprovalByContentId(
          threadData.thread.id
        );
        const sharedDraft =
          await sharedDraftsService.getSharedDraftInfoByDraftId(
            threadData.thread.id
          );

        // Construct base URL for shared links
        const baseUrl =
          process.env.NEXT_PUBLIC_BASE_URL ||
          `${req.nextUrl.protocol}//${req.nextUrl.host}`;

        return {
          ...threadData,
          approval,
          shareLink: sharedDraft
            ? `${baseUrl}/shared/${sharedDraft.accessToken}`
            : null,
        };
      })
    );

    return NextResponse.json({
      tweets: pendingTweetsWithMeta,
      threads: pendingThreadsWithMeta,
    });
  } catch (error) {
    console.error("Error fetching pending approvals:", error);
    return NextResponse.json(
      { error: "Failed to fetch pending approvals" },
      { status: 500 }
    );
  }
}

/**
 * PATCH - Approve or reject content
 *
 * Handles approval or rejection of content by team admins.
 * Updates content status and approval records accordingly.
 */
export async function PATCH(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      draftId,
      contentType,
      teamId,
      sendBackForRevisions,
      rejectionReason,
      approve,
    } = body;

    console.dir(body, { depth: null });

    // Validate request
    if (!draftId || !teamId || !contentType) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify the user is a team admin
    const isAdmin = await teamInvitesService.isTeamAdmin(
      teamId,
      userData.userId
    );

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only team admins can approve or request for revision" },
        { status: 403 }
      );
    }

    if (approve) {
      //
      // Handle approval
      if (contentType === "tweet") {
        await draftTweetsService.approveTweet(draftId, userData.userId);
      } else if (contentType === "thread") {
        await draftThreadsService.approveThread(draftId, userData.userId);
      } else {
        return NextResponse.json(
          { error: "Invalid content type" },
          { status: 400 }
        );
      }
      //   // Update approval record
      //   await contentApprovalsService.updateApprovalStatus(
      //     approval.id,
      //     "approved",
      //     {
      //       currentApprovals: 1,
      //       approvers: [userData.userId],
      //     }
      //   );
      return NextResponse.json({
        success: true,
        message: `${contentType} approved successfully`,
        status: "approved",
      });
    } else {
      // // If sending back for revisions, set status back to "draft"
      // await this.prisma.shared_drafts.update({
      //   where: { id: updatedWonBid.sharedDraft.id },
      //   data: {
      //     status: "draft",
      //   },
      // });
      // if (draftType === "tweet") {
      //   // Update tweet status back to draft
      //   await this.prisma.draft_tweets.update({
      //     where: { id: draftId },
      //     data: {
      //       status: "draft",
      //       updatedAt: new Date().toISOString(),
      //     },
      //   });
      // } else if (draftType === "thread") {
      //   // Update thread status back to draft
      //   await this.prisma.draft_threads.update({
      //     where: { id: draftId },
      //     data: {
      //       status: "draft",
      //       updatedAt: new Date().toISOString(),
      //     },
      //   });
      //   // Also update all tweets in the thread
      //   const thread = await this.prisma.draft_threads.findUnique({
      //     where: { id: draftId },
      //     select: { tweetIds: true },
      //   });
      //   if (thread) {
      //     // Parse the JSON array of tweet IDs
      //     const tweetIds = JSON.parse(thread.tweetIds);
      //     // Update all tweets in the thread to draft status
      //     await this.prisma.draft_tweets.updateMany({
      //       where: {
      //         id: { in: tweetIds },
      //       },
      //       data: {
      //         status: "draft",
      //         updatedAt: new Date().toISOString(),
      //       },
      //     });
      //   }
      // }
      // // Content was sent back for revisions - notify the buyer
      // await notificationService.createNotification({
      //   userId: updatedWonBid.buyerId,
      //   type: "revision_requested",
      //   title: "Revision Requested",
      //   content: `The creator has requested revisions for your content in auctioned slot <a href='/slots/${updatedWonBid.auction.id}' style="color: #1da1f2; text-decoration: none; font-weight: medium;">${updatedWonBid.auction.title}</a>. <span style="display: inline-block; margin-top: 8px; font-weight: medium; color: #e7e9ea;">Revisions remaining: <span style="color: #1da1f2;">${updatedWonBid.maxRevisions - updatedWonBid.revisionsUsed}</span></span>. <div style="margin-top: 12px; margin-bottom: 12px; padding: 12px; border-radius: 12px; background-color: #16181c; border: 1px solid #2f3336; color: #e7e9ea; font-size: 14px;">${rejectionReason}</div> <a href='/content/compose/twitter/?content=${updatedWonBid.sharedDraftId}' style="display: inline-block; background-color: #1da1f2; color: white; padding: 10px 16px; border-radius: 9999px; text-decoration: none; font-weight: medium; font-size: 14px; text-align: center; transition: background-color 0.2s;">Access the draft here</a>`,
      //   sourceId: updatedWonBid.auction.id,
      //   sourceType: "auction",
      //   isRead: false,
      //   isPinned: false,
      //   isImportant: true,
      //   createdAt: new Date().toISOString(),
      //   actorId: updatedWonBid.creatorId,
      //   actorName: updatedWonBid.creator.name,
      //   actorUsername: updatedWonBid.creator.username,
      //   actorProfileUrl: updatedWonBid.creator.profileImageUrl!,
      // });
      // // Get the approval record
      // const approval =
      //   await contentApprovalsService.getApprovalByContentId(contentId);
      // if (!approval) {
      //   return NextResponse.json(
      //     { error: "No approval record found for this content" },
      //     { status: 404 }
      //   );
      // }
      //   // Update approval record
      //   await contentApprovalsService.updateApprovalStatus(
      //     approval.id,
      //     "rejected",
      //     {
      //       rejectionReason,
      //     }
      //   );
      //   return NextResponse.json({
      //     success: true,
      //     message: `${contentType} rejected successfully`,
      //     status: "rejected",
      //     reason: rejectionReason,
      //   });
      // } else {
      //   return NextResponse.json(
      //     { error: "Invalid action. Use 'approve' or 'reject'." },
      //     { status: 400 }
      //   );
      // }
    }
  } catch (error) {
    console.error("Error handling approval action:", error);
    return NextResponse.json(
      { error: "Failed to process approval action" },
      { status: 500 }
    );
  }
}
