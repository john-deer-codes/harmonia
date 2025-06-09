// /app/api/shared-draft/[token]/route.ts
import { NextRequest, NextResponse } from "next/server";
import {
  draftTweetsService,
  draftThreadsService,
  userTokensService,
  sharedDraftsService,
  sharedDraftCommentsService,
  slotService,
} from "@/lib/db/services";
import { getMediaUrls } from "@/utils/mediaUrl";
import { getUserData } from "@/lib/session";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    // Must
    const userData = await getUserData(req);

    const { token } = await params;
    console.log(" extracted token ", token);
    // First, get the shared draft info using the access token
    const sharedDraft = await sharedDraftsService.getSharedDraftByToken(token);

    // console.log("the shared draft we got", sharedDraft);

    if (!sharedDraft) {
      return NextResponse.json(
        { error: "Shared draft not found or expired" },
        { status: 404 }
      );
    }

    // Iterate through the 4 modes;
    const slotId = sharedDraft.slotId;
    const campaignId = sharedDraft.campaignId;
    const draftTeamId = sharedDraft.teamId; //TODO
    const draftCreatorId = sharedDraft.creatorId;

    if (slotId) {
      console.log(" i'm inside checkinf for creator auction slot id");
      // TODO: 1. check if it's for an auctioned slot
      console.log(" got into slot id check lmao");
      // Must be Authenticated to see this draft
      if (!userData) {
        return NextResponse.json(
          {
            error: "You need to be signed in to view this  Draft",
          },
          { status: 401 }
        );
      }

      // Prevent watching over someone
      if (sharedDraft.status != "pending_approval") {
        console.log("halo", draftCreatorId, userData.userId);
        if (draftCreatorId == userData.userId) {
          return NextResponse.json(
            {
              error: "Submit this content from the content editor for review",
            },
            { status: 404 }
          );
        }
        return NextResponse.json(
          {
            error:
              "Please excercise patience, the Author is still working on this piece",
          },
          { status: 404 }
        );
      }

      const wonBid =
        await slotService.getWonAuctionedSlotBidDetailsBySlotId(slotId);
      if (!wonBid) {
        return NextResponse.json(
          { error: "Won bid not found" },
          { status: 404 }
        );
      }

      // Check authorization -
      // both buyer and creator can view
      if (
        sharedDraft.auctionBuyerId! !== userData.userId &&
        sharedDraft.auctionCreatorId !== userData.userId
      ) {
        return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
      }
    } else if (campaignId) {
      // TODO: 2. check if it's for a campaign
      console.log(" i'm inside checkinf for brand campaign slot id");

      // Must be Authenticated to see this draft
      if (!userData) {
        return NextResponse.json(
          {
            error: "You need to be signed in to view this Draft",
          },
          { status: 401 }
        );
      }

      // Prevent watching over someone
      if (sharedDraft.status != "pending_approval") {
        console.log("halo", draftCreatorId, userData.userId);
        if (draftCreatorId == userData.userId) {
          return NextResponse.json(
            {
              error: "Submit this content from the content editor for review",
            },
            { status: 404 }
          );
        }
        return NextResponse.json(
          {
            error:
              "Please excercise patience, the Author is still working on this piece",
          },
          { status: 404 }
        );
      }
      const wonCampaignBid = await slotService.getWonCampaignBidDetails(
        campaignId,
        draftCreatorId
      );
      if (!wonCampaignBid) {
        return NextResponse.json(
          { error: "Won bid not found" },
          { status: 404 }
        );
      }

      // Check authorization -
      // both buyer and creator can view
      if (
        sharedDraft.campaignCreatorId! !== userData.userId &&
        sharedDraft.campaignOwnerId !== userData.userId
      ) {
        return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
      }
    } else if (draftTeamId) {
      // TODO: 3. check if it's for a Team
      console.log(" i'm inside checking for team id");

      // Must be Authenticated to see this draft
      if (!userData) {
        return NextResponse.json(
          {
            error: "You need to be signed in to view this Draft",
          },
          { status: 401 }
        );
      }

      // Prevent watching over someone
      if (sharedDraft.status != "pending_approval") {
        console.log("halo", draftCreatorId, userData.userId);
        if (draftCreatorId == userData.userId) {
          return NextResponse.json(
            {
              error: "Submit this content from the content editor for review",
            },
            { status: 404 }
          );
        }
        return NextResponse.json(
          {
            error:
              "Please excercise patience, the Author is still working on this piece",
          },
          { status: 404 }
        );
      }

      // Check authorization -
      // both admin and creator can view
      if (
        draftCreatorId !== userData.userId &&
        draftTeamId !== userData.userId
      ) {
        return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
      }
    } else {
      // TODO: 4. check for normal sharing
    }

    // Get the author's information from user_tokens
    const authorTokens = await userTokensService.getUserTokens(
      sharedDraft.creatorId
    );

    // console.log("author tokens", authorTokens);
    if (!authorTokens) {
      return NextResponse.json(
        { error: "Author information not found" },
        { status: 404 }
      );
    }

    // Then get the actual draft content based on type
    let draft;
    if (sharedDraft.draftType === "tweet") {
      draft = await draftTweetsService.getDraftTweet(
        sharedDraft.draftId,
        sharedDraft.creatorId
      );

      // console.log(" draft tweet", draft);

      if (draft) {
        // Add signed URLs for media if present
        if (draft.media && draft.media.mediaIds.length > 0) {
          const mediaUrls = await getMediaUrls(
            draft.media.mediaIds,
            sharedDraft.creatorId
          );

          // Replace mediaIds with signed URLs directly
          draft = {
            ...draft,
            authorName: authorTokens.name,
            authorHandle: `@${authorTokens.username}`,
            authorProfileUrl: authorTokens.profileImageUrl,
            media: {
              ...draft.media,
              mediaIds: mediaUrls,
            },
          };
        } else {
          draft = {
            ...draft,
            authorName: authorTokens.name,
            authorHandle: `@${authorTokens.username}`,
            authorProfileUrl: authorTokens.profileImageUrl,
          };
        }
      }
    } else {
      const threadData = await draftThreadsService.getDraftThread(
        sharedDraft.draftId,
        sharedDraft.creatorId
      );

      // console.log(" draft tweet", threadData);

      if (threadData) {
        // Process media URLs for each tweet in the thread
        const tweetsWithAuthor = await Promise.all(
          threadData.tweets
            .sort((a, b) => {
              // Handle null or undefined positions
              const posA =
                a.position === null || a.position === undefined
                  ? 0
                  : a.position;
              const posB =
                b.position === null || b.position === undefined
                  ? 0
                  : b.position;
              return posA - posB;
            })
            .map(async (tweet) => {
              if (tweet.media && tweet.media.mediaIds.length > 0) {
                const mediaUrls = await getMediaUrls(
                  tweet.media.mediaIds,
                  sharedDraft.creatorId
                );

                return {
                  ...tweet,
                  authorName: authorTokens.name,
                  authorHandle: `@${authorTokens.username}`,
                  authorProfileUrl: authorTokens.profileImageUrl,
                  media: {
                    ...tweet.media,
                    mediaIds: mediaUrls, // Replace mediaIds with signed URLs
                  },
                };
              } else {
                return {
                  ...tweet,
                  authorName: authorTokens.name,
                  authorHandle: `@${authorTokens.username}`,
                  authorProfileUrl: authorTokens.profileImageUrl,
                };
              }
            })
        );

        draft = {
          ...threadData.thread,
          tweets: tweetsWithAuthor,
          authorName: authorTokens.name,
          authorHandle: `@${authorTokens.username}`,
          authorProfileUrl: authorTokens.profileImageUrl,
        };
      }
    }

    if (!draft) {
      return NextResponse.json(
        { error: "Original draft not found or has been deleted" },
        { status: 404 }
      );
    }

    // Get comments if enabled
    const comments = sharedDraft.canComment
      ? await sharedDraftCommentsService.getComments(sharedDraft.id)
      : [];

    return NextResponse.json({
      draft,
      comments,
      canComment: sharedDraft.canComment,
      expiresAt: sharedDraft.expiresAt,
      creatorId: sharedDraft.auctionCreatorId,
      buyerId: sharedDraft.auctionBuyerId,
      slotId: sharedDraft.slotId,
      campaignId: sharedDraft.campaignId,
      campaignOwnerId: sharedDraft.campaignOwnerId,
      campaignCreatorId: sharedDraft.campaignCreatorId,
    });
  } catch (error) {
    console.error("Error fetching shared draft:", error);
    return NextResponse.json(
      { error: "Failed to fetch shared draft" },
      { status: 500 }
    );
  }
}
