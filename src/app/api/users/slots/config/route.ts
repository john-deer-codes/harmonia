// app/api/slots/config/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
export const dynamic = "force-dynamic";

// PUT - Update user configuration
export async function PUT(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const configData = await req.json();

    // Validate configuration data
    if (
      typeof configData.timezone !== "string" ||
      typeof configData.naturalPosting !== "boolean"
    ) {
      return NextResponse.json(
        { error: "Invalid configuration format" },
        { status: 400 }
      );
    }

    // Update user config
    await prismaDb.user_tokens.update({
      where: { userId: userData.userId },
      data: {
        slotConfig: JSON.stringify(configData),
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

// GET - Get user configuration
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user configuration
    const userConfig = await prismaDb.user_tokens.findUnique({
      where: { userId: userData.userId },
      select: {
        slotConfig: true,
      },
    });

    // Parse configuration or return defaults
    const config = userConfig?.slotConfig
      ? JSON.parse(userConfig.slotConfig)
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
