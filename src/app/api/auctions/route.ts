// app/api/auctions/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get URL search params
    const searchParams = req.nextUrl.searchParams;
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") || "10");

    // Build where clause for the query
    const whereClause: any = { userId: userData.userId };
    if (status) {
      whereClause.status = status;
    }

    // Query auctions from the database
    const auctions = await prismaDb.auctions.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        slot: true, // Include related slot data
      },
    });

    return NextResponse.json({ auctions });
  } catch (error) {
    console.error("Error fetching auctions:", error);
    return NextResponse.json(
      { error: "Failed to fetch auctions" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse the request body
    const auctionData = await req.json();

    // Validate required fields
    if (!auctionData.auctionId || !auctionData.slotId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Current timestamp
    const now = new Date().toISOString();

    // Create the auction record in the database
    const auction = await prismaDb.auctions.create({
      data: {
        id: auctionData.auctionId,
        userId: userData.userId,
        slotId: auctionData.slotId,
        title: auctionData.title,
        description: auctionData.description,
        category: auctionData.category,
        basePrice: parseFloat(auctionData.basePrice),
        startsAt: auctionData.startsAt,
        duration: parseInt(auctionData.duration), // Hours
        visibility: auctionData.visibility,
        nftRequired: auctionData.visibility === "invite",
        nftCollectionId: auctionData.nftCollection || null,
        maxRevisions: parseInt(auctionData.maxRevisions),
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
    });

    // Also update the slot status to reflect it's now auctioned
    await prismaDb.user_slots.update({
      where: { id: auctionData.slotId },
      data: {
        status: "auctioned",
        auctionId: auctionData.auctionId,
        updatedAt: now,
      },
    });

    return NextResponse.json({ success: true, auction });
  } catch (error) {
    console.error("Error creating auction:", error);
    return NextResponse.json(
      { error: "Failed to create auction" },
      { status: 500 }
    );
  }
}
