// app/api/auctions/won/route.ts
import { prismaDb } from "@/lib/db/prisma_service";
import { getCurrentUserWithSocialAccounts } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// GET /api/auctions/won - Get auctions won by the authenticated user
export async function GET(req: NextRequest) {
  try {
    const userSession = await getCurrentUserWithSocialAccounts();
    if (!userSession) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const socialAccountIds = userSession.socialAccounts.map((sa) => sa.id);

    const teamMemberships = await prismaDb.team_members.findMany({
      where: { socialAccountId: { in: socialAccountIds } },
      select: { teamId: true },
    });

    const teamIds = teamMemberships.map((tm) => tm.teamId);

    const { searchParams } = new URL(req.url);
    const limit = searchParams.get("limit")
      ? parseInt(searchParams.get("limit")!)
      : 10;
    const offset = searchParams.get("offset")
      ? parseInt(searchParams.get("offset")!)
      : 0;

    const wonAuctions = await prismaDb.won_auction_bids.findMany({
      where: {
        winnerTeamId: { in: teamIds },
      },
      include: {
        auction: {
          include: {
            creator: {
              include: {
                owner: true,
              },
            },
          },
        },
        winner: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
      skip: offset,
    });

    return NextResponse.json(wonAuctions);
  } catch (error) {
    console.error("Error fetching won auctions:", error);
    return NextResponse.json(
      { error: "Failed to fetch won auctions" },
      { status: 500 }
    );
  }
}
