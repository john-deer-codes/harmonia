// app/api/slots/config/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userConfig = await prismaDb.user_tokens.findUnique({
      where: { userId: userData.userId },
      select: {
        slotConfig: true,
      },
    });

    const config = userConfig?.slotConfig
      ? JSON.parse(userConfig.slotConfig)
      : { timezone: "", naturalPosting: false };

    return NextResponse.json(config);
  } catch (error) {
    console.error("Error fetching config:", error);
    return NextResponse.json(
      { error: "Failed to fetch config" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const config = await req.json();

    // Update the config
    await prismaDb.user_tokens.update({
      where: { userId: userData.userId },
      data: {
        slotConfig: JSON.stringify(config),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating config:", error);
    return NextResponse.json(
      { error: "Failed to update config" },
      { status: 500 }
    );
  }
}
