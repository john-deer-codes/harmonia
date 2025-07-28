// app/api/users/slots/config/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";
export const dynamic = "force-dynamic";

// PUT - Update team configuration
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { teamId, timezone, naturalPosting } = await req.json();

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
        { error: "You do not have permission to update config for this team." },
        { status: 403 }
      );
    }

    // Validate configuration data
    if (typeof timezone !== "string" || typeof naturalPosting !== "boolean") {
      return NextResponse.json(
        { error: "Invalid configuration format" },
        { status: 400 }
      );
    }

    // Update the team's slotConfig JSON field
    await prismaDb.teams.update({
      where: { id: teamId },
      data: {
        slotConfig: {
          timezone,
          naturalPosting,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating config:", error);
    return NextResponse.json(
      { error: "Failed to update configuration" },
      { status: 500 }
    );
  }
}

// GET - Get team configuration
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
        { error: "You do not have access to this team's config." },
        { status: 403 }
      );
    }

    // Get team configuration from the slotConfig field
    const team = await prismaDb.teams.findUnique({
      where: { id: teamId },
      select: { slotConfig: true },
    });

    // Parse configuration or return defaults
    const config = team?.slotConfig
      ? team.slotConfig
      : { timezone: "America > New York", naturalPosting: false };

    return NextResponse.json(config);
  } catch (error) {
    console.error("Error fetching config:", error);
    return NextResponse.json(
      { error: "Failed to fetch configuration" },
      { status: 500 }
    );
  }
}
