// app/api/users/evergreen-pools/[poolId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole, EvergreenSelectionMode } from "@prisma/client";

// GET - Fetch a specific evergreen pool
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

    // Get the specific pool with posts
    const pool = await prismaDb.evergreen_pools.findFirst({
      where: {
        id: poolId,
        teamId,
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

    if (!pool) {
      return NextResponse.json(
        { error: "Evergreen pool not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(pool);
  } catch (error) {
    console.error("Error fetching evergreen pool:", error);
    return NextResponse.json(
      { error: "Failed to fetch evergreen pool" },
      { status: 500 }
    );
  }
}

// PUT - Update a specific evergreen pool
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ poolId: string }> }
) {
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
            "You do not have permission to update evergreen pools for this team.",
        },
        { status: 403 }
      );
    }

    // Check if pool exists and belongs to team
    const existingPool = await prismaDb.evergreen_pools.findFirst({
      where: {
        id: poolId,
        teamId,
      },
    });

    if (!existingPool) {
      return NextResponse.json(
        { error: "Evergreen pool not found" },
        { status: 404 }
      );
    }

    // Validate selection mode if provided
    if (poolData.selectionMode) {
      const validModes = Object.values(EvergreenSelectionMode);
      if (!validModes.includes(poolData.selectionMode)) {
        return NextResponse.json(
          { error: "Invalid selection mode" },
          { status: 400 }
        );
      }
    }

    // Check for duplicate name if name is being changed
    if (poolData.name && poolData.name !== existingPool.name) {
      const duplicatePool = await prismaDb.evergreen_pools.findFirst({
        where: {
          teamId,
          name: poolData.name,
          id: { not: poolId },
        },
      });

      if (duplicatePool) {
        return NextResponse.json(
          { error: "A pool with this name already exists in this team" },
          { status: 409 }
        );
      }
    }

    // Update pool
    const updatedPool = await prismaDb.evergreen_pools.update({
      where: { id: poolId },
      data: {
        name: poolData.name,
        description: poolData.description,
        selectionMode: poolData.selectionMode,
        isActive: poolData.isActive,
        cooldownDays: poolData.cooldownDays,
        currentIndex: poolData.currentIndex,
        totalUses: poolData.totalUses,
        metadata: poolData.metadata,
        updatedAt: new Date(),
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

    return NextResponse.json(updatedPool);
  } catch (error) {
    console.error("Error updating evergreen pool:", error);
    return NextResponse.json(
      { error: "Failed to update evergreen pool" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a specific evergreen pool
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ poolId: string }> }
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
            "You do not have permission to delete evergreen pools for this team.",
        },
        { status: 403 }
      );
    }

    // Check if pool exists and belongs to team
    const existingPool = await prismaDb.evergreen_pools.findFirst({
      where: {
        id: poolId,
        teamId,
      },
    });

    if (!existingPool) {
      return NextResponse.json(
        { error: "Evergreen pool not found" },
        { status: 404 }
      );
    }

    // Check if pool is referenced by any slots
    const referencingSlots = await prismaDb.slots.findMany({
      where: { evergreenPoolId: poolId },
      select: { id: true, day: true, startTime: true },
    });

    if (referencingSlots.length > 0) {
      return NextResponse.json(
        {
          error: "Cannot delete pool: it is referenced by existing slots",
          referencingSlots,
        },
        { status: 409 }
      );
    }

    // Delete pool (posts will be cascade deleted)
    await prismaDb.evergreen_pools.delete({
      where: { id: poolId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting evergreen pool:", error);
    return NextResponse.json(
      { error: "Failed to delete evergreen pool" },
      { status: 500 }
    );
  }
}
