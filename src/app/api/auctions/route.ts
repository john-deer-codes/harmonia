import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { auctionService } from "@/lib/db/services";
import {
  AuctionWithDetails,
  CreateAuctionInput,
} from "@/lib/db/services/auction_service";
import { getCurrentUserWithSocialAccounts } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// GET /api/auctions - Get all auctions with optional filters
export async function GET(
  req: NextRequest
): Promise<NextResponse<AuctionWithDetails[] | { error: string }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") || undefined;
    const creatorTeamId = searchParams.get("creatorTeamId") || undefined;
    const minPrice = searchParams.get("minPrice")
      ? parseFloat(searchParams.get("minPrice")!)
      : undefined;
    const maxPrice = searchParams.get("maxPrice")
      ? parseFloat(searchParams.get("maxPrice")!)
      : undefined;
    const isNftGated =
      searchParams.get("isNftGated") === "true" ? true : undefined;
    const nftCollectionId = searchParams.get("nftCollectionId") || undefined;
    const limit = searchParams.get("limit")
      ? parseInt(searchParams.get("limit")!)
      : 10;
    const offset = searchParams.get("offset")
      ? parseInt(searchParams.get("offset")!)
      : 0;

    const auctions = await auctionService.getActiveAuctions({
      category,
      creatorTeamId,
      minPrice,
      maxPrice,
      isNftGated,
      nftCollectionId,
      limit,
      offset,
    });

    return NextResponse.json(auctions);
  } catch (error) {
    console.error("Error fetching auctions:", error);
    return NextResponse.json(
      { error: "Failed to fetch auctions" },
      { status: 500 }
    );
  }
}

// POST /api/auctions - Create a new auction
export async function POST(
  req: NextRequest
): Promise<NextResponse<{ auctionId: string } | { error: string }>> {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body: CreateAuctionInput & { socialAccountId: string } =
      await req.json();

    // Basic validation
    if (
      !body.creatorTeamId ||
      !body.slotId ||
      !body.title ||
      !body.basePrice ||
      !body.startsAt ||
      !body.endsAt ||
      !body.socialAccountId
    ) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Validate that the socialAccountId belongs to the current user
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: body.socialAccountId,
        userId: session.user.id,
        isActive: true,
      },
    });
    if (!socialAccount) {
      return NextResponse.json(
        { error: "Invalid socialAccountId for current user" },
        { status: 403 }
      );
    }

    // Authorization check: is this social account a team member with proper role?
    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: body.creatorTeamId,
        socialAccountId: body.socialAccountId,
      },
    });

    if (
      !teamMembership ||
      !["owner", "manager", "admin"].includes(teamMembership.role)
    ) {
      return NextResponse.json(
        { error: "Not authorized to create an auction for this team" },
        { status: 403 }
      );
    }

    // Remove socialAccountId before passing to service (not in DB schema)
    const { socialAccountId, ...auctionInput } = body;
    const auctionId = await auctionService.createAuction(auctionInput);

    return NextResponse.json({ auctionId }, { status: 201 });
  } catch (error) {
    console.error("Error creating auction:", error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Failed to create auction" },
      { status: 500 }
    );
  }
}

// PATCH /api/auctions - Update blockchain auction ID or status
export async function PATCH(request: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body
    const body = await request.json();

    if (!body.auctionId) {
      return NextResponse.json(
        { error: "Auction ID is required" },
        { status: 400 }
      );
    }

    // Check if updating blockchain ID
    if (body.blockchainAuctionId) {
      await auctionService.updateBlockchainId(
        body.auctionId,
        body.blockchainAuctionId
      );
    }

    // Check if updating escrow account
    if (body.escrowAccount) {
      await auctionService.updateEscrowAccount(
        body.auctionId,
        body.escrowAccount
      );
    }

    // Check if updating status
    if (body.status) {
      await auctionService.updateAuctionStatus(body.auctionId, body.status);
    }

    // Return the updated auction
    const auction = await auctionService.getAuctionById(body.auctionId);
    return NextResponse.json(auction);
  } catch (error: any) {
    console.error("Error in PATCH /api/auctions:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
