// app/api/slots/tag/[tagId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// GET - Fetch a specific tag
export async function GET(
  req: NextRequest,
  { params }: { params: { tagId: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tag = await prismaDb.user_tags.findFirst({
      where: {
        id: params.tagId,
        userId: userData.userId,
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
  { params }: { params: { tagId: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updateData = await req.json();

    // Check if tag exists and belongs to user
    const existingTag = await prismaDb.user_tags.findFirst({
      where: {
        id: params.tagId,
        userId: userData.userId,
      },
    });

    if (!existingTag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    // If updating name, check for conflicts
    if (updateData.name && updateData.name.trim() !== existingTag.name) {
      const conflictTag = await prismaDb.user_tags.findFirst({
        where: {
          userId: userData.userId,
          name: updateData.name.trim(),
          id: { not: params.tagId },
        },
      });

      if (conflictTag) {
        return NextResponse.json(
          { error: "A tag with this name already exists" },
          { status: 409 }
        );
      }
    }

    // Update the tag
    const updatedTag = await prismaDb.user_tags.update({
      where: { id: params.tagId },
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
  { params }: { params: { tagId: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if tag exists and belongs to user
    const existingTag = await prismaDb.user_tags.findFirst({
      where: {
        id: params.tagId,
        userId: userData.userId,
      },
    });

    if (!existingTag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    // Use transaction to safely delete tag and update associated slots
    await prismaDb.$transaction(async (tx) => {
      // First, remove the tag reference from all slots that use it
      await tx.user_slots.updateMany({
        where: {
          userId: userData.userId,
          tag: params.tagId,
        },
        data: {
          tag: null,
          updatedAt: new Date().toISOString(),
        },
      });

      // Then delete the tag
      await tx.user_tags.delete({
        where: { id: params.tagId },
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
