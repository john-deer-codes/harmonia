import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import {
  staggeredPostService,
  StaggeredPostWithDraft,
} from "../../../../../lib/db/services/staggered_posts_service";
import { ContentProvider, ContentPost } from "@/types/drafts";

export async function POST(request: NextRequest) {
  try {
    // Authentication check
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    // now.setHours(now.getHours() + 10); // add 10 hours for testing
    logToFile("Starting scheduled staggeredpublication check");
    // Get pending staggered posts
    const pendingStaggeredPosts =
      await staggeredPostService.getPendingStaggeredPosts(now);

    if (pendingStaggeredPosts.length === 0) {
      return NextResponse.json({
        processed: 0,
        successful: 0,
        failed: 0,
        results: [],
      });
    }

    const results = {
      processed: 0,
      successful: 0,
      failed: 0,
      results: [] as Array<{
        postId: string;
        draftId: string;
        postIndex: number;
        success: boolean;
        error?: string;
        platformPostId?: string;
      }>,
    };

    // Process staggered posts in parallel
    const processPromises = pendingStaggeredPosts.map(async (staggeredPost) => {
      results.processed++;

      try {
        // Get the post content from the draft_team_post's draft
        let postContent: string | undefined;

        // Get the appropriate social account for posting (team owner or draft creator)
        const postingSocialAccount =
          staggeredPost.draft_team_post.draft.team?.owner ||
          staggeredPost.draft_team_post.draft.socialAccount;

        try {
          const draftContent = staggeredPost.draft_team_post.draft
            .content as ContentProvider;
          let posts: ContentPost[] = [];

          // Use the provider from the social account to dynamically select posts
          const provider =
            postingSocialAccount.provider as keyof ContentProvider;

          posts = draftContent[provider] || [];

          if (!Array.isArray(posts)) {
            posts = [posts];
          }

          const post = posts[staggeredPost.postIndex];
          postContent = post?.content;
        } catch (error) {
          throw new Error(
            `Invalid draft content format for draft ${staggeredPost.teamDraftDraftId}`
          );
        }

        if (!postContent) {
          throw new Error(
            `No content found for post index ${staggeredPost.postIndex}`
          );
        }

        // Get previous post ID for reply chaining
        const replyToPostId = await staggeredPostService.getPreviousPostId(
          staggeredPost.teamDraftDraftId,
          staggeredPost.teamDraftTeamId,
          staggeredPost.teamDraftCreatedAt,
          staggeredPost.postIndex
        );

        // Publish the individual post
        const response: any = {};
        // const response = await publishSinglePost(
        //   postContent,
        //   postingSocialAccount,
        //   replyToPostId || undefined
        // );

        // Update staggered post with success
        await staggeredPostService.updateStaggeredPostStatus(
          staggeredPost.id,
          "published",
          {
            publishedAt: new Date(),
            platformPostId: response.data.id,
            replyToPostId: replyToPostId || undefined,
          }
        );

        return {
          postId: staggeredPost.id,
          draftId: staggeredPost.teamDraftDraftId,
          postIndex: staggeredPost.postIndex,
          success: true,
          platformPostId: response.data.id,
        };
      } catch (error) {
        console.error(
          `Failed to publish staggered post ${staggeredPost.id}:`,
          error
        );

        // Update staggered post with failure
        await staggeredPostService.updateStaggeredPostStatus(
          staggeredPost.id,
          "failed",
          {
            error: error instanceof Error ? error.message : "Unknown error",
            retryCount: (staggeredPost.retryCount || 0) + 1,
          }
        );

        return {
          postId: staggeredPost.id,
          draftId: staggeredPost.teamDraftDraftId,
          postIndex: staggeredPost.postIndex,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        };
      }
    });

    // Wait for all posts to be processed
    const processedResults = await Promise.all(processPromises);

    // Aggregate results
    for (const result of processedResults) {
      if (result.success) {
        results.successful++;
      } else {
        results.failed++;
      }
      results.results.push(result);
    }

    return NextResponse.json(results);

    // TODO: Implement staggered post publishing
  } catch (error) {
    console.error("Error in scheduled publication:", error);
    logError(error, "Scheduled publication failed");

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to process scheduled content",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
