// app/api/users/evergreen-posts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// GET - Fetch evergreen posts for a team (with optional pool filter)
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");
    const poolId = searchParams.get("poolId");

    if (!teamId) {
      return NextResponse.json({ error: "Missing teamId" }, { status: 400 });
    }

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

    // Build where clause
    const whereClause: any = {
      pool: { teamId },
    };

    if (poolId) {
      whereClause.poolId = poolId;
    }

    // Get evergreen posts
    const posts = await prismaDb.evergreen_posts.findMany({
      where: whereClause,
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
      orderBy: [{ pool: { name: "asc" } }, { position: "asc" }],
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

// POST - Create a new evergreen post
export async function POST(req: NextRequest) {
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
            "You do not have permission to create evergreen posts for this team.",
        },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!postData.poolId || !postData.draftId) {
      return NextResponse.json(
        { error: "Pool ID and Draft ID are required" },
        { status: 400 }
      );
    }

    // Verify pool exists and belongs to team
    const pool = await prismaDb.evergreen_pools.findFirst({
      where: {
        id: postData.poolId,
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

    // Check if draft is already in the pool
    const existingPost = await prismaDb.evergreen_posts.findFirst({
      where: {
        poolId: postData.poolId,
        draftId: postData.draftId,
      },
    });

    if (existingPost) {
      return NextResponse.json(
        { error: "This draft is already in the specified pool" },
        { status: 409 }
      );
    }

    // Get the next position for the pool
    const maxPosition = await prismaDb.evergreen_posts.aggregate({
      where: { poolId: postData.poolId },
      _max: { position: true },
    });

    const nextPosition = (maxPosition._max.position || -1) + 1;

    // Create new evergreen post
    const newPost = await prismaDb.evergreen_posts.create({
      data: {
        poolId: postData.poolId,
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
        pool: {
          select: {
            id: true,
            name: true,
            selectionMode: true,
          },
        },
      },
    });

    return NextResponse.json(newPost);
  } catch (error) {
    console.error("Error creating evergreen post:", error);
    return NextResponse.json(
      { error: "Failed to create evergreen post" },
      { status: 500 }
    );
  }
}
