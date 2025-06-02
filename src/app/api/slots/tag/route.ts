// app/api/slots/tag/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// POST - Create a new tag
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tagData = await req.json();

    // Validate required fields
    if (!tagData.name?.trim()) {
      return NextResponse.json(
        { error: "Tag name is required" },
        { status: 400 }
      );
    }

    // Check tag limit (10 tags max)
    const existingTagCount = await prismaDb.user_tags.count({
      where: { userId: userData.userId },
    });

    if (existingTagCount >= 10) {
      return NextResponse.json(
        { error: "Maximum of 10 tags allowed" },
        { status: 409 }
      );
    }

    // Check for duplicate tag name
    const existingTag = await prismaDb.user_tags.findFirst({
      where: {
        userId: userData.userId,
        name: tagData.name.trim(),
      },
    });

    if (existingTag) {
      return NextResponse.json(
        { error: "A tag with this name already exists" },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();

    // Create new tag
    const newTag = await prismaDb.user_tags.create({
      data: {
        id:
          tagData.id ||
          `tag_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: userData.userId,
        name: tagData.name.trim(),
        color: tagData.color || "#1D9BF0",
        createdAt: now,
        updatedAt: now,
      },
    });

    return NextResponse.json(newTag);
  } catch (error) {
    console.error("Error creating tag:", error);
    return NextResponse.json(
      { error: "Failed to create tag" },
      { status: 500 }
    );
  }
}
