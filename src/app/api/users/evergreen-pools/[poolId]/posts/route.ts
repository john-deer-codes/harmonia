// app/api/users/evergreen-pools/[poolId]/posts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// GET - Fetch all posts in a specific evergreen pool
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ poolId: string }> }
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

    const { poolId } = await params;

    // Permission: must be at least a viewer
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.viewer
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have access to this team's evergreen pools." },
        { status: 403 }
      );
    }

    // Verify pool exists and belongs to team
    const pool = await prismaDb.evergreen_pools.findFirst({
      where: {
        id: poolId,
        teamId,
      },
    });

    if (!pool) {
      return NextResponse.json(
        { error: "Evergreen pool not found" },
        { status: 404 }
      );
    }

    // Get posts in the pool
    const posts = await prismaDb.evergreen_posts.findMany({
      where: { poolId },
      include: {
        draft: {
          select: {
            id: true,
            content: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { position: "asc" },
    });

    return NextResponse.json({ posts });
  } catch (error) {
    console.error("Error fetching evergreen posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch evergreen posts" },
      { status: 500 }
    );
  }
}

// POST - Add a new post to an evergreen pool
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ poolId: string }> }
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

    const { poolId } = await params;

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
            "You do not have permission to add posts to evergreen pools for this team.",
        },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!postData.draftId) {
      return NextResponse.json(
        { error: "Draft ID is required" },
        { status: 400 }
      );
    }

    // Verify pool exists and belongs to team
    const pool = await prismaDb.evergreen_pools.findFirst({
      where: {
        id: poolId,
        teamId,
      },
    });

    if (!pool) {
      return NextResponse.json(
        { error: "Evergreen pool not found" },
        { status: 404 }
      );
    }

    // Verify draft exists and belongs to team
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

    // Check if draft is already in this pool
    const existingPost = await prismaDb.evergreen_posts.findFirst({
      where: {
        poolId,
        draftId: postData.draftId,
      },
    });

    if (existingPost) {
      return NextResponse.json(
        { error: "This draft is already in the pool" },
        { status: 409 }
      );
    }

    // Get the next position
    const maxPosition = await prismaDb.evergreen_posts.aggregate({
      where: { poolId },
      _max: { position: true },
    });

    const nextPosition = (maxPosition._max.position || -1) + 1;

    // Create new evergreen post
    const newPost = await prismaDb.evergreen_posts.create({
      data: {
        poolId,
        draftId: postData.draftId,
        position:
          postData.position !== undefined ? postData.position : nextPosition,
        weight: postData.weight || 1,
        isActive: postData.isActive !== false,
        metadata: postData.metadata || null,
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
      },
    });

    return NextResponse.json(newPost);
  } catch (error) {
    console.error("Error adding evergreen post:", error);
    return NextResponse.json(
      { error: "Failed to add evergreen post" },
      { status: 500 }
    );
  }
}

// PUT - Bulk update post positions and weights in a pool
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ poolId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { posts, teamId } = await req.json();
    if (!teamId || !Array.isArray(posts)) {
      return NextResponse.json(
        { error: "Missing teamId or posts array" },
        { status: 400 }
      );
    }

    const { poolId } = await params;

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

    // Verify pool exists and belongs to team
    const pool = await prismaDb.evergreen_pools.findFirst({
      where: {
        id: poolId,
        teamId,
      },
    });

    if (!pool) {
      return NextResponse.json(
        { error: "Evergreen pool not found" },
        { status: 404 }
      );
    }

    // Update posts in transaction
    await prismaDb.$transaction(async (tx) => {
      for (const post of posts) {
        if (post.id) {
          await tx.evergreen_posts.update({
            where: {
              id: post.id,
              poolId, // Ensure post belongs to this pool
            },
            data: {
              position: post.position,
              weight: post.weight,
              isActive: post.isActive,
              metadata: post.metadata,
              updatedAt: new Date(),
            },
          });
        }
      }
    });

    // Return updated posts
    const updatedPosts = await prismaDb.evergreen_posts.findMany({
      where: { poolId },
      include: {
        draft: {
          select: {
            id: true,
            content: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { position: "asc" },
    });

    return NextResponse.json({ posts: updatedPosts });
  } catch (error) {
    console.error("Error updating evergreen posts:", error);
    return NextResponse.json(
      { error: "Failed to update evergreen posts" },
      { status: 500 }
    );
  }
}
