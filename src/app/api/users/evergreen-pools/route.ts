// app/api/users/evergreen-pools/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole, EvergreenSelectionMode } from "@prisma/client";

// GET - Fetch all evergreen pools for the team
export async function GET(req: NextRequest) {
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

    // Get the team's evergreen pools with posts
    const pools = await prismaDb.evergreen_pools.findMany({
      where: { teamId },
      include: {
        posts: {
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
        },
        _count: {
          select: { posts: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ pools });
  } catch (error) {
    console.error("Error fetching evergreen pools:", error);
    return NextResponse.json(
      { error: "Failed to fetch evergreen pools" },
      { status: 500 }
    );
  }
}

// POST - Create a new evergreen pool for a team
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const poolData = await req.json();
    const teamId = poolData.teamId;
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
            "You do not have permission to create evergreen pools for this team.",
        },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!poolData.name) {
      return NextResponse.json(
        { error: "Pool name is required" },
        { status: 400 }
      );
    }

    // Validate selection mode
    const validModes = Object.values(EvergreenSelectionMode);
    if (
      poolData.selectionMode &&
      !validModes.includes(poolData.selectionMode)
    ) {
      return NextResponse.json(
        { error: "Invalid selection mode" },
        { status: 400 }
      );
    }

    // Check for duplicate pool name within team
    const existingPool = await prismaDb.evergreen_pools.findFirst({
      where: {
        teamId,
        name: poolData.name,
      },
    });

    if (existingPool) {
      return NextResponse.json(
        { error: "A pool with this name already exists in this team" },
        { status: 409 }
      );
    }

    // Create new pool
    const newPool = await prismaDb.evergreen_pools.create({
      data: {
        teamId,
        name: poolData.name,
        description: poolData.description || null,
        selectionMode:
          poolData.selectionMode || EvergreenSelectionMode.sequential,
        isActive: poolData.isActive !== false,
        cooldownDays: poolData.cooldownDays || 30,
        currentIndex: 0,
        totalUses: 0,
        metadata: poolData.metadata || null,
      },
      include: {
        posts: {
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
        },
        _count: {
          select: { posts: true },
        },
      },
    });

    return NextResponse.json(newPool);
  } catch (error) {
    console.error("Error creating evergreen pool:", error);
    return NextResponse.json(
      { error: "Failed to create evergreen pool" },
      { status: 500 }
    );
  }
}
