import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { auctionService } from "@/lib/db/services";

// GET /api/auctions - Get all auctions with optional filters
export async function GET(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Check if we're filtering for specific auctions
    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get("category");
    const status = searchParams.get("status");
    const creatorId = searchParams.get("creatorId");
    const minPrice = searchParams.get("minPrice")
      ? Number(searchParams.get("minPrice"))
      : undefined;
    const maxPrice = searchParams.get("maxPrice")
      ? Number(searchParams.get("maxPrice"))
      : undefined;
    const isNftGated = searchParams.get("isNftGated") === "true";
    const nftCollectionId = searchParams.get("nftCollectionId") || undefined;
    const limit = searchParams.get("limit")
      ? Number(searchParams.get("limit"))
      : 10;
    const offset = searchParams.get("offset")
      ? Number(searchParams.get("offset"))
      : 0;

    // Get auctions with filters
    const auctions = await auctionService.getActiveAuctions({
      category: category || undefined,
      creatorId: creatorId || undefined,
      minPrice,
      maxPrice,
      isNftGated: searchParams.has("isNftGated") ? isNftGated : undefined,
      nftCollectionId,
      limit,
      offset,
    });

    return NextResponse.json(auctions);
  } catch (error: any) {
    console.error("Error in GET /api/auctions:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/auctions - Create a new auction
export async function POST(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body
    const { auctionData } = await request.json();

    // console.log(" printing auction data");
    // console.dir(auctionData, { depth: null });

    const startDate = new Date(auctionData.startsAt);
    const endDate = new Date(startDate);
    const hours = Math.floor(auctionData.duration);
    const minutes = Math.round((auctionData.duration - hours) * 60);
    endDate.setHours(endDate.getHours() + hours);
    endDate.setMinutes(endDate.getMinutes() + minutes);
    const endsAtStr = endDate.toISOString();

    // Create auction
    const auctionId = await auctionService.createAuction({
      userId: userData.userId,
      slotId: auctionData.slotId,
      title: auctionData.title,
      description: auctionData.description,
      category: auctionData.category,
      basePrice: auctionData.basePrice,
      startsAt: auctionData.startsAt,
      endsAt: endsAtStr,
      duration: auctionData.duration,
      visibility: auctionData.visibility,
      nftRequired: auctionData.nftRequired,
      nftCollectionId: auctionData.nftCollectionId,
      maxRevisions: auctionData.maxRevisions,
      configHash: auctionData.configHash,
      blockchainAuctionId: auctionData.blockchainAuctionId,
      blockchainSlotId: auctionData.blockchainSlotId,
      escrowAccount: auctionData.escrowAccount,
    });

    console.log(" auction id", auctionId);

    // Return the created auction
    const auction = await auctionService.getAuctionById(auctionId);
    return NextResponse.json(auction);
  } catch (error: any) {
    console.error("Error in POST /api/auctions:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/auctions - Update blockchain auction ID or status
export async function PATCH(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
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
