import { prismaDb } from "@/lib/db/prisma_service";
import { contentService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";
import { DraftStatus } from "@prisma/client";
import { nanoid } from "nanoid";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "Content ID is required" },
        { status: 400 }
      );
    }

    const content = await contentService.getContent(id, session.user.id);
    if (!content) {
      return NextResponse.json({ error: "Content not found" }, { status: 404 });
    }

    return NextResponse.json(content);
  } catch (error) {
    console.error("Error fetching content:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    // Exclude mediaContent from the request body
    const { mediaContent: _, ...bodyWithoutMediaContent } = body;
    const {
      socialAccountId,
      provider,
      posts,
      status,
      slotId,
      tags,
      campaignId,
      teamId,
      scheduledFor,
      requiresApproval,
      checklist,
      metadata,
    } = bodyWithoutMediaContent;

    if (!id) {
      return NextResponse.json(
        { error: "Content ID is required" },
        { status: 400 }
      );
    }

    if (!provider) {
      return NextResponse.json(
        { error: "Provider is required" },
        { status: 400 }
      );
    }

    // Check if content exists and user has access
    const existingContent = await contentService.getContent(
      id,
      session.user.id
    );
    if (!existingContent) {
      return NextResponse.json(
        { error: "Content not found or access denied" },
        { status: 404 }
      );
    }

    // If socialAccountId is being changed, verify the new social account belongs to the current user
    if (
      socialAccountId &&
      socialAccountId !== existingContent.socialAccountId
    ) {
      const socialAccount = await prismaDb.social_accounts.findFirst({
        where: {
          id: socialAccountId,
          userId: session.user.id,
          isActive: true,
        },
      });

      if (!socialAccount) {
        return NextResponse.json(
          { error: "Social account not found or access denied" },
          { status: 403 }
        );
      }
    }

    // If teamId is provided, verify user has access to that team
    if (teamId && teamId !== existingContent.teamId) {
      const targetSocialAccountId =
        socialAccountId || existingContent.socialAccountId;
      const teamMembership = await prismaDb.team_members.findFirst({
        where: {
          teamId,
          socialAccountId: targetSocialAccountId,
        },
      });

      if (!teamMembership) {
        return NextResponse.json(
          { error: "You don't have access to this team" },
          { status: 403 }
        );
      }
    }

    // Validate posts structure if provided
    if (posts && Array.isArray(posts)) {
      for (const post of posts) {
        if (!post.content) {
          return NextResponse.json(
            { error: "Each post must have content" },
            { status: 400 }
          );
        }
      }
    }

    // Add IDs to posts if not provided
    const postsWithIds = posts
      ? posts.map((post: any) => ({
          ...post,
          id: post.id || nanoid(),
        }))
      : existingContent.posts;

    const updatedContent = {
      ...existingContent,
      socialAccountId: socialAccountId || existingContent.socialAccountId,
      posts: postsWithIds,
      status: status || existingContent.status,
      slotId: slotId !== undefined ? slotId : existingContent.slotId,
      tags: tags !== undefined ? tags : existingContent.metadata?.tags || [],
      campaignId:
        campaignId !== undefined ? campaignId : existingContent.campaignId,
      teamId: teamId !== undefined ? teamId : existingContent.teamId,
      scheduledFor: scheduledFor
        ? new Date(scheduledFor)
        : existingContent.scheduledFor,
      requiresApproval:
        requiresApproval !== undefined
          ? requiresApproval
          : existingContent.requiresApproval,
      checklist:
        checklist !== undefined ? checklist : existingContent.checklist,
      metadata: metadata !== undefined ? metadata : existingContent.metadata,
      updatedAt: new Date(),
    };

    await contentService.saveContent(updatedContent);

    // Fetch the updated content with author information
    const result = await contentService.getContent(id, session.user.id);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error updating content:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "Content ID is required" },
        { status: 400 }
      );
    }

    await contentService.deleteContent(id, session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting content:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { error: "Content not found or access denied" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { status, rejectionReason } = body;

    if (!id || !status) {
      return NextResponse.json(
        { error: "Content ID and status are required" },
        { status: 400 }
      );
    }

    const validStatuses = [
      "draft",
      "pending_approval",
      "approved",
      "rejected",
      "scheduled",
      "published",
      "published_failed",
    ];

    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        {
          error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
        },
        { status: 400 }
      );
    }

    await contentService.updateContentStatus(
      id,
      status as DraftStatus,
      session.user.id,
      rejectionReason
    );

    // Fetch the updated content
    const updatedContent = await contentService.getContent(id, session.user.id);

    return NextResponse.json(updatedContent);
  } catch (error) {
    console.error("Error updating content status:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { error: "Content not found or access denied" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
