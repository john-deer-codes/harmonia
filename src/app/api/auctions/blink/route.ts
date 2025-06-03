import {
  findBidPDA,
  findAuctionEscrowTokenAccountPDA,
  findFeeVaultPDA,
  findPlatformConfigPDA,
  Helm,
  HelmIDL,
} from "@/services/helm";
import { USDCMINT } from "@/utils/helm";
import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";

import * as anchor from "@coral-xyz/anchor";
import {
  ActionGetRequest,
  ActionPostRequest,
  ActionGetResponse,
  ACTIONS_CORS_HEADERS,
  BLOCKCHAIN_IDS,
} from "@solana/actions";
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  PublicKey,
  TransactionMessage,
  Connection,
  VersionedTransaction,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
  Keypair,
} from "@solana/web3.js";
import { auctionService } from "@/lib/db/services";

const blockchainId = BLOCKCHAIN_IDS.devnet;
const connection = new Connection("https://api.devnet.solana.com");

// Headers with CORS and blockchain information
const headers = {
  ...ACTIONS_CORS_HEADERS,
  "x-blockchain-ids": blockchainId,
  "x-action-version": "2.4",
};

export const OPTIONS = async () => {
  return new Response(null, { headers });
};

export const GET = async (req: Request) => {
  try {
    // Get auction ID from request
    const url = new URL(req.url);
    const auctionId = url.searchParams.get("auctionId");

    if (!auctionId) {
      return Response.json(
        { error: "Missing auctionId parameter" },
        { status: 400, headers }
      );
    }

    // Get auction details from service
    const auction = await auctionService.getAuctionById(auctionId);

    if (!auction) {
      return Response.json(
        { error: "Auction not found" },
        { status: 404, headers }
      );
    }

    // Calculate suggested bid amounts
    const currentBid = auction.currentPrice / 1_000_000; // Convert from lamports to USDC
    const minIncrease = currentBid * 0.001; // 0.1% minimum increase
    const minNextBid = Math.ceil(currentBid + minIncrease); // Round to whole number

    // Round to whole numbers
    const smallBid = Math.ceil(currentBid * 1.05); // 5% increase rounded up
    const mediumBid = Math.ceil(currentBid * 1.1); // 10% increase rounded up
    const largeBid = Math.ceil(currentBid * 1.2); // 20% increase rounded up

    // Format date for display
    const slotDate = new Date(auction.slotDate);
    const formattedDate = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(slotDate);

    // Format time for display
    const slotTime = auction.slotTime || "TBD";

    // Create a more descriptive title
    const title = `Bid on ${auction.creatorUsername || "Creator"}'s Content Slot`;

    // Create a more informative description
    const description = `Secure a premium content slot on ${formattedDate} at ${slotTime}. Current high bid: ${currentBid} USDC. Winner gets content creation from ${auction.creatorUsername || "the creator"} with ${auction.maxRevisions} revision(s).`;

    // Create more informative bid labels
    const getPercentageLabel = (amount: number, percentage: number) => {
      return `${amount} USDC (+${percentage}%)`;
    };

    const payload: ActionGetResponse = {
      title: title,
      icon: `${new URL("/logo.png", req.url).toString()}`,
      description: description,
      label: "Place Your Bid",
      links: {
        actions: [
          {
            type: "transaction",
            href: `/api/auctions/blink?auctionId=${auctionId}&userBid=${smallBid}`,
            label: getPercentageLabel(smallBid, 5),
          },
          {
            type: "transaction",
            href: `/api/auctions/blink?auctionId=${auctionId}&userBid=${mediumBid}`,
            label: getPercentageLabel(mediumBid, 10),
          },
          {
            type: "transaction",
            href: `/api/auctions/blink?auctionId=${auctionId}&userBid=${largeBid}`,
            label: getPercentageLabel(largeBid, 20),
          },
          {
            type: "transaction",
            href: `/api/auctions/blink?auctionId=${auctionId}`,
            label: "Custom Bid Amount",
            parameters: [
              {
                type: "text",
                name: "userBid",
                label: `Enter your bid (minimum: ${minNextBid} USDC)`,
                required: true,
              },
            ],
          },
        ],
      },
    };

    // Calculate time remaining if auction is ending soon
    if (auction.status === "ending-soon") {
      // Calculate time remaining based on end date
      const now = new Date();
      const endsAt = new Date(auction.endsAt);
      const diffMs = endsAt.getTime() - now.getTime();

      // Format time remaining
      let timeRemaining = "";
      if (diffMs > 0) {
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMinutes = Math.floor(
          (diffMs % (1000 * 60 * 60)) / (1000 * 60)
        );
        timeRemaining = `${diffHours}h ${diffMinutes}m`;

        payload.description =
          `🔥 ENDING SOON: ${timeRemaining} left! ` + payload.description;
      }
    }

    // Add NFT gating info if applicable
    if (auction.isNftGated && auction.nftCollectionId) {
      payload.description += ` 🔒 This auction requires ownership of an NFT from the ${auction.nftCollectionId || "required"} collection.`;
    }

    return Response.json(payload, { headers });
  } catch (error: any) {
    console.error("Error in GET /api/auctions/blink:", error);
    return Response.json({ error: error.message }, { status: 500, headers });
  }
};

export const POST = async (req: Request) => {
  try {
    // Get query parameters from the URL
    const url = new URL(req.url);
    const auctionId = url.searchParams.get("auctionId");
    const userBidFromRequest = url.searchParams.get("userBid") || undefined;

    if (!auctionId) {
      return Response.json(
        { error: "Missing auctionId parameter" },
        { status: 400, headers }
      );
    }

    const body: ActionPostRequest<{ userBid?: string }> = await req.json();
    console.dir(body, { depth: null });

    // Get user's wallet from the request body
    const bidderAccount = new PublicKey(body.account);

    // Get bid amount from either URL or body
    const userBid = parseFloat(
      (userBidFromRequest || body.data?.userBid || "0") as string
    );

    console.log("account", bidderAccount.toString(), "user bid", userBid);

    // Get auction details
    const auction = await auctionService.getAuctionById(auctionId!);
    if (!auction) {
      return Response.json(
        { error: "Auction not found" },
        { status: 404, headers }
      );
    }

    // Verify auction is active
    if (auction.status !== "active") {
      return Response.json(
        { error: "Auction is not active" },
        { status: 400, headers }
      );
    }

    // Validate bid amount (must be at least 0.1% higher than current bid)
    const currentBid = auction.currentPrice / 1_000_000; // Convert from lamports to USDC
    const minBid = currentBid * 1.001;

    if (userBid < minBid) {
      return Response.json(
        { error: `Bid must be at least ${minBid} USDC` },
        { status: 400, headers }
      );
    }

    // Setup for transaction - using a non-signing wallet with the bidder's public key
    const anchorProvider = new AnchorProvider(
      connection,
      {
        publicKey: bidderAccount,
        signTransaction: async () => {
          throw new Error("not implemented");
        },
        signAllTransactions: async () => {
          throw new Error("not implemented");
        },
      },
      { commitment: "processed" }
    );

    anchor.setProvider(anchorProvider);

    const program = new Program<Helm>(
      HelmIDL as unknown as Helm,
      anchorProvider
    );

    const currentTimestamp = new BN(Math.floor(Date.now() / 1000));
    const bidAmountLamports = new BN(Math.floor(userBid * 1_000_000));

    // Get account addresses from auction data
    const auctionPDA = new PublicKey(auction.blockchainAuctionId!);

    // Get platform config PDA
    const [platformConfigPDA] = findPlatformConfigPDA();

    // Get escrow PDA - if it's provided in the auction data, use that,
    // otherwise derive it using the helper function
    let escrowPDA: PublicKey;
    if (auction.escrowAccount) {
      escrowPDA = new PublicKey(auction.escrowAccount);
    } else {
      const [derivedEscrowPDA] = findAuctionEscrowTokenAccountPDA(auctionPDA);
      escrowPDA = derivedEscrowPDA;
    }

    // Get bidder's Associated Token Account for USDC
    const bidderTokenAccount = getAssociatedTokenAddressSync(
      USDCMINT,
      bidderAccount,
      true
    );

    // Find the fee vault token account
    const [feeVaultTokenAccountPDA] = findFeeVaultPDA();

    // Get previous highest bidder (if any)
    let previousHighestBid = null;

    // Create the bid PDA
    const [bidPDA] = findBidPDA(auctionPDA, bidderAccount);

    // Add instructions for nft verification if needed
    let nftTokenAccount = null;
    if (auction.isNftGated && auction.nftCollectionId) {
      // In a real implementation, you'd need to find the user's NFT token account
      // This would require more complex logic to find which token in their wallet
      // belongs to the required collection
      // For now, we'll just leave it as null which means no NFT verification
    }

    console.log(
      auctionPDA.toString(),
      bidPDA.toString(),
      escrowPDA.toString(),
      bidderTokenAccount.toString(),
      platformConfigPDA.toString(),
      feeVaultTokenAccountPDA.toString(),
      previousHighestBid ?? "lol".toString(),
      nftTokenAccount ?? "lol1".toString(),
      USDCMINT.toString(),
      bidderAccount.toString()
    );

    // Build the transaction
    const bidIx = await program.methods
      .placeBid(bidAmountLamports, currentTimestamp)
      .accountsStrict({
        auction: auctionPDA,
        bid: bidPDA,
        escrow: escrowPDA,
        bidderTokenAccount: bidderTokenAccount,
        platformConfig: platformConfigPDA,
        feeVaultTokenAccount: feeVaultTokenAccountPDA,
        previousHighestBid: previousHighestBid,
        nftTokenAccount: nftTokenAccount,
        usdcMint: USDCMINT,
        bidder: bidderAccount,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .signers([])
      .instruction();

    // Create the transaction message
    const msg = new TransactionMessage({
      payerKey: bidderAccount,
      recentBlockhash: (await connection.getLatestBlockhash()).blockhash,
      instructions: [bidIx],
    });

    // Create versioned transaction
    const tx = new VersionedTransaction(msg.compileToV0Message());

    // Log information for debugging
    console.log("Created bid transaction for auction:", auctionId);
    console.log("Bidder:", bidderAccount.toString());
    console.log("Bid amount:", userBid, "USDC");

    // Return the serialized transaction
    const response = {
      type: "transaction",
      transaction: Buffer.from(tx.serialize()).toString("base64"),
    };

    return Response.json(response, { headers });
  } catch (error: any) {
    console.error("Error in POST /api/auctions/blink:", error);
    return Response.json({ error: error.message }, { status: 500, headers });
  }
};
