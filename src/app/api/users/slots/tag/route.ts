// app/api/users/slots/tag/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// POST - Create a new tag
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tagData = await req.json();
    const teamId = tagData.teamId;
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
        { error: "You do not have permission to create tags for this team." },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!tagData.name?.trim()) {
      return NextResponse.json(
        { error: "Tag name is required" },
        { status: 400 }
      );
    }

    // Check tag limit (10 tags max)
    const existingTagCount = await prismaDb.tags.count({
      where: { teamId },
    });

    if (existingTagCount >= 10) {
      return NextResponse.json(
        { error: "Maximum of 10 tags allowed for this team" },
        { status: 409 }
      );
    }

    // Check for duplicate tag name
    const existingTag = await prismaDb.tags.findFirst({
      where: {
        teamId,
        name: tagData.name.trim(),
      },
    });

    if (existingTag) {
      return NextResponse.json(
        { error: "A tag with this name already exists for this team" },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();

    // Create new tag
    const newTag = await prismaDb.tags.create({
      data: {
        id:
          tagData.id ||
          `tag_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        teamId,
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
