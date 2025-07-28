import { prismaDb } from "@/lib/db/prisma_service";
import { auctionService } from "@/lib/db/services";
import { getCurrentUserWithSocialAccounts } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

// GET /api/auctions/:id - Get auction details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    if (!id) {
      return NextResponse.json(
        { error: "Auction ID required" },
        { status: 400 }
      );
    }

    const auction = await auctionService.getAuctionById(id);
    if (!auction) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    // console.log(" seen auctions", auction);

    return NextResponse.json(auction);
  } catch (error) {
    console.error(`Error fetching auction ${id}:`, error);
    return NextResponse.json(
      { error: "Failed to fetch auction" },
      { status: 500 }
    );
  }
}

// PATCH /api/auctions/:id - Update auction
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auctionId = (await params).id;

  try {
    const userSession = await getCurrentUserWithSocialAccounts();
    if (!userSession) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();

    const auction = await auctionService.getAuctionById(auctionId);
    if (!auction) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    // Authorization check
    const socialAccountIds = userSession.socialAccounts.map((sa) => sa.id);

    // Get the actual auction from database to get the creatorTeamId
    const auctionFromDb = await prismaDb.auctions.findUnique({
      where: { id: auctionId },
      select: { creatorTeamId: true },
    });

    if (!auctionFromDb) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: auctionFromDb.creatorTeamId,
        socialAccountId: { in: socialAccountIds },
      },
    });

    if (
      !teamMembership ||
      !["owner", "manager", "admin"].includes(teamMembership.role)
    ) {
      return NextResponse.json(
        { error: "Not authorized to update this auction" },
        { status: 403 }
      );
    }

    await auctionService.updateAuction(auctionId, body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(`Error updating auction ${auctionId}:`, error);
    return NextResponse.json(
      { error: "Failed to update auction" },
      { status: 500 }
    );
  }
}

// DELETE /api/auctions/:id - Cancel auction
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auctionId = (await params).id;

  try {
    const userSession = await getCurrentUserWithSocialAccounts();
    if (!userSession) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Get the actual auction from database to get the creatorTeamId
    const auctionFromDb = await prismaDb.auctions.findUnique({
      where: { id: auctionId },
      select: { creatorTeamId: true },
    });

    if (!auctionFromDb) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    // Authorization check
    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: auctionFromDb.creatorTeamId,
        socialAccountId: {
          in: userSession.socialAccounts.map((sa) => sa.id),
        },
        role: { in: ["owner", "manager"] }, // Only owners and managers can delete
      },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "Not authorized to delete this auction" },
        { status: 403 }
      );
    }

    // Using the user's primary social account ID for the cancellation for now
    await auctionService.cancelAuction(auctionId, teamMembership.teamId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(`Error deleting auction ${auctionId}:`, error);
    return NextResponse.json(
      { error: "Failed to delete auction" },
      { status: 500 }
    );
  }
}
