// app/api/users/evergreen-posts/[postId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// GET - Fetch a specific evergreen post
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json({ error: "Missing teamId" }, { status: 400 });
    }

    const { postId } = await params;

    // Permission: must be at least a viewer
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.viewer
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have access to this team's evergreen posts." },
        { status: 403 }
      );
    }

    // Get the specific post
    const post = await prismaDb.evergreen_posts.findFirst({
      where: {
        id: postId,
        pool: { teamId },
      },
      include: {
        draft: {
          select: {
            id: true,
            content: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        pool: {
          select: {
            id: true,
            name: true,
            selectionMode: true,
            teamId: true,
          },
        },
      },
    });

    if (!post) {
      return NextResponse.json(
        { error: "Evergreen post not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(post);
  } catch (error) {
    console.error("Error fetching evergreen post:", error);
    return NextResponse.json(
      { error: "Failed to fetch evergreen post" },
      { status: 500 }
    );
  }
}

// PUT - Update a specific evergreen post
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const postData = await req.json();
    const teamId = postData.teamId;
    if (!teamId) {
      return NextResponse.json({ error: "Missing teamId" }, { status: 400 });
    }

    const { postId } = await params;

    // Permission: must be at least an editor
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.editor
    );
    if (!hasPermission) {
      return NextResponse.json(
        {
          error:
            "You do not have permission to update evergreen posts for this team.",
        },
        { status: 403 }
      );
    }

    // Check if post exists and belongs to team
    const existingPost = await prismaDb.evergreen_posts.findFirst({
      where: {
        id: postId,
        pool: { teamId },
      },
      include: {
        pool: true,
      },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: "Evergreen post not found" },
        { status: 404 }
      );
    }

    // If changing draft, verify new draft exists and belongs to team
    if (postData.draftId && postData.draftId !== existingPost.draftId) {
      const draft = await prismaDb.drafts.findFirst({
        where: {
          id: postData.draftId,
          teamId,
        },
      });

      if (!draft) {
        return NextResponse.json(
          { error: "Draft not found or not accessible" },
          { status: 404 }
        );
      }

      // Check if new draft is already in the same pool
      const duplicatePost = await prismaDb.evergreen_posts.findFirst({
        where: {
          poolId: existingPost.poolId,
          draftId: postData.draftId,
          id: { not: postId },
        },
      });

      if (duplicatePost) {
        return NextResponse.json(
          { error: "This draft is already in the pool" },
          { status: 409 }
        );
      }
    }

    // Update post
    const updatedPost = await prismaDb.evergreen_posts.update({
      where: { id: postId },
      data: {
        draftId: postData.draftId,
        position: postData.position,
        weight: postData.weight,
        isActive: postData.isActive,
        metadata: postData.metadata,
        updatedAt: new Date(),
      },
      include: {
        draft: {
          select: {
            id: true,
            content: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        pool: {
          select: {
            id: true,
            name: true,
            selectionMode: true,
          },
        },
      },
    });

    return NextResponse.json(updatedPost);
  } catch (error) {
    console.error("Error updating evergreen post:", error);
    return NextResponse.json(
      { error: "Failed to update evergreen post" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a specific evergreen post
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { teamId } = await req.json();
    if (!teamId) {
      return NextResponse.json({ error: "Missing teamId" }, { status: 400 });
    }

    const { postId } = await params;

    // Permission: must be at least an editor
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.editor
    );
    if (!hasPermission) {
      return NextResponse.json(
        {
          error:
            "You do not have permission to delete evergreen posts for this team.",
        },
        { status: 403 }
      );
    }

    // Check if post exists and belongs to team
    const existingPost = await prismaDb.evergreen_posts.findFirst({
      where: {
        id: postId,
        pool: { teamId },
      },
      include: {
        pool: true,
      },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: "Evergreen post not found" },
        { status: 404 }
      );
    }

    // Delete post
    await prismaDb.evergreen_posts.delete({
      where: { id: postId },
    });

    // After deletion, reorder remaining posts in the pool to maintain sequential positions
    const remainingPosts = await prismaDb.evergreen_posts.findMany({
      where: { poolId: existingPost.poolId },
      orderBy: { position: "asc" },
    });

    // Update positions to be sequential
    await prismaDb.$transaction(
      remainingPosts.map((post, index) =>
        prismaDb.evergreen_posts.update({
          where: { id: post.id },
          data: { position: index },
        })
      )
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting evergreen post:", error);
    return NextResponse.json(
      { error: "Failed to delete evergreen post" },
      { status: 500 }
    );
  }
}
