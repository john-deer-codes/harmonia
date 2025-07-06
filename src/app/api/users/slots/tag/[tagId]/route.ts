// app/api/users/slots/tag/[tagId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// GET - Fetch a specific tag
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tagId: string }> }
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

    // Permission: must be at least a viewer
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.viewer
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have permission to view tags for this team" },
        { status: 403 }
      );
    }

    const tag = await prismaDb.tags.findFirst({
      where: {
        id: (await params).tagId,
        teamId,
      },
    });

    if (!tag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    return NextResponse.json(tag);
  } catch (error) {
    console.error("Error fetching tag:", error);
    return NextResponse.json({ error: "Failed to fetch tag" }, { status: 500 });
  }
}

// PUT - Update a specific tag
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ tagId: string }> }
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

    // Permission: must be at least an editor
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.editor
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have permission to update tags for this team" },
        { status: 403 }
      );
    }

    const updateData = await req.json();
    const tagId = (await params).tagId;

    // Check if tag exists and belongs to team
    const existingTag = await prismaDb.tags.findFirst({
      where: {
        id: tagId,
        teamId,
      },
    });

    if (!existingTag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    // If updating name, check for conflicts within the team
    if (updateData.name && updateData.name.trim() !== existingTag.name) {
      const conflictTag = await prismaDb.tags.findFirst({
        where: {
          teamId,
          name: updateData.name.trim(),
          id: { not: tagId },
        },
      });

      if (conflictTag) {
        return NextResponse.json(
          { error: "A tag with this name already exists in this team" },
          { status: 409 }
        );
      }
    }

    // Update the tag
    const updatedTag = await prismaDb.tags.update({
      where: { id: tagId },
      data: {
        ...updateData,
        name: updateData.name?.trim() || existingTag.name,
        updatedAt: updateData.updatedAt || new Date().toISOString(),
      },
    });

    return NextResponse.json(updatedTag);
  } catch (error) {
    console.error("Error updating tag:", error);
    return NextResponse.json(
      { error: "Failed to update tag" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a specific tag
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ tagId: string }> }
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

    // Permission: must be at least an editor
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.editor
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have permission to delete tags for this team" },
        { status: 403 }
      );
    }

    const tagId = (await params).tagId;

    // Check if tag exists and belongs to team
    const existingTag = await prismaDb.tags.findFirst({
      where: {
        id: tagId,
        teamId,
      },
    });

    if (!existingTag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    // Use transaction to safely delete tag and update associated slots
    await prismaDb.$transaction(async (tx) => {
      // First, remove the tag reference from all slots that use it
      await tx.slots.updateMany({
        where: {
          teamId,
          tagId: tagId,
        },
        data: {
          tagId: null,
          updatedAt: new Date().toISOString(),
        },
      });

      // Then delete the tag
      await tx.tags.delete({
        where: { id: tagId },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting tag:", error);
    return NextResponse.json(
      { error: "Failed to delete tag" },
      { status: 500 }
    );
  }
}
