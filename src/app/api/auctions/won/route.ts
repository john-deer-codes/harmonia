// app/api/auctions/won/route.ts
import { prismaDb } from "@/lib/db/prisma_service";
import { getCurrentUserWithSocialAccounts } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// GET /api/auctions/won - Get auctions won by the authenticated user or by teamId
export async function GET(req: NextRequest) {
  try {
    const userSession = await getCurrentUserWithSocialAccounts();
    if (!userSession) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");
    const summary = searchParams.get("summary") === "true";
    const limit = searchParams.get("limit")
      ? parseInt(searchParams.get("limit")!)
      : 100;
    const offset = searchParams.get("offset")
      ? parseInt(searchParams.get("offset")!)
      : 0;

    let teamIds: string[] = [];
    if (teamId) {
      teamIds = [teamId];
    } else {
      const socialAccountIds = userSession.socialAccounts.map((sa) => sa.id);
      const teamMemberships = await prismaDb.team_members.findMany({
        where: { socialAccountId: { in: socialAccountIds } },
        select: { teamId: true },
      });
      teamIds = teamMemberships.map((tm) => tm.teamId);
    }

    if (!teamIds.length) {
      return NextResponse.json(
        { error: "No teamId provided and user has no teams" },
        { status: 400 }
      );
    }

    const wonAuctions = await prismaDb.won_auction_bids.findMany({
      where: {
        winnerTeamId: { in: teamIds },
      },
      include: {
        auction: {
          include: summary
            ? undefined
            : {
                creator: {
                  include: {
                    owner: true,
                  },
                },
              },
        },
        winner: summary ? false : true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
      skip: offset,
    });

    if (summary) {
      // Only return id, title, and slotId for each auction
      const result = wonAuctions
        .map((wa) => wa.auction)
        .filter((a) => a)
        .map((a) => ({ id: a.id, title: a.title, slotId: a.slotId }));
      return NextResponse.json(result);
    } else {
      // Full detail (old behavior)
      return NextResponse.json(wonAuctions);
    }
  } catch (error) {
    console.error("Error fetching won auctions:", error);
    return NextResponse.json(
      { error: "Failed to fetch won auctions" },
      { status: 500 }
    );
  }
}
