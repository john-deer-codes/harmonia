import {
  findBidPDA,
  findAuctionEscrowTokenAccountPDA,
  findFeeVaultPDA,
  getHelmProgram,
  Helm,
  HelmIDL,
} from "@/services/helm";
import { USDCMINT } from "@/utils/helm";
import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";

import * as anchor from "@coral-xyz/anchor";
import NodeWallet from "@coral-xyz/anchor/dist/cjs/nodewallet";
import {
  ActionGetRequest,
  ActionPostRequest,
  ActionGetResponse,
  ACTIONS_CORS_HEADERS,
  BLOCKCHAIN_IDS,
} from "@solana/actions";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {
  PublicKey,
  TransactionMessage,
  Connection,
  TransactionInstruction,
  VersionedTransaction,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
  clusterApiUrl,
  Keypair,
} from "@solana/web3.js";

const blockchainId = BLOCKCHAIN_IDS.devnet;

// let connection = new Connection(clusterApiUrl("devnet"));
// const connection = new Connection("http://127.0.0.1:8899", "confirmed");

const connection = new Connection("https://api.devnet.solana.com");

// const wallet = new anchor.Wallet(keypair);
const wallet = new NodeWallet(new Keypair());
const anchorProvider = new AnchorProvider(connection, wallet, {
  commitment: "processed",
});

anchor.setProvider(anchorProvider);

// Set the provider globally if needed

const headers = {
  ...ACTIONS_CORS_HEADERS,
  "x-blockchain-ids": blockchainId,
  "x-action-version": "2.4",
};

export const OPTIONS = async () => {
  //
  return new Response(null, { headers });
};

export const GET = async (req: Request) => {
  //

  const currentBid = 1;
  const smallBid = currentBid * 1.1;
  const mediumBid = currentBid * 1.5;
  const largeBid = currentBid * 2.0;
  const payload: ActionGetResponse = {
    title: "Harmonia Helm",
    icon: `${new URL("/logo.png", req.url).toString()}`,
    description: "Monetize your influence",
    label: "Bid for Slot",
    links: {
      actions: [
        {
          type: "transaction",
          href: `/api/auctions/blink?userBid=${smallBid}`,
          label: `${smallBid} USDC`,
        },
        {
          type: "transaction",
          href: `/api/auctions/blink?userBid=${mediumBid}`,
          label: `${mediumBid} USDC`,
        },
        {
          type: "transaction",
          href: `/api/auctions/blink?userBid=${largeBid}`,
          label: `${largeBid} USDC`,
        },
        {
          type: "transaction",
          href: "/api/auctions/blink",
          label: "Bid for Slot",
          parameters: [
            {
              type: "text",
              name: "userBid",
              label: "Enter your preferred amount in USDC",
              required: true,
            },
          ],
        },
      ],
    },
  };

  //   need to check if they is registered on our platform

  return Response.json(payload, { headers });
};

export const POST = async (req: Request) => {
  //
  // Get query parameters from the URL
  const url = new URL(req.url);
  const userBidFromRequest = url.searchParams.get("userBid") || "0";

  const body: ActionPostRequest<{ userBid?: string }> = await req.json();
  console.dir(body, { depth: null });

  const bidderAccount = new PublicKey(body.account);
  const userBid = parseFloat(
    (userBidFromRequest || body.data?.userBid || "0") as string
  );

  console.log("account", bidderAccount.toString(), "user bid", userBid);
  const currentTimestamp = new BN(Math.floor(Date.now() / 1000));
  const bidAmountLamports = new BN(Math.floor(userBid * 1_000_000));

  let program = new Program<Helm>(HelmIDL as unknown as Helm, anchorProvider);

  const platformConfigPDA = new PublicKey("");
  const auctionPDA = new PublicKey("");
  const bidderTokenAccount = new PublicKey("");

  // Bid PDA
  const [bidPDA] = findBidPDA(auctionPDA, bidderAccount);

  // Escrow PDA
  // this is wrong
  const [escrowPDA] = findAuctionEscrowTokenAccountPDA(auctionPDA);

  // Fee vault PDA
  const [feeVaultTokenAccountPDA] = findFeeVaultPDA(platformConfigPDA);

  const bidIx = await program.methods
    .placeBid(bidAmountLamports, currentTimestamp)
    .accountsPartial({
      auction: auctionPDA,
      bid: bidPDA,
      escrow: escrowPDA,
      bidderTokenAccount: bidderTokenAccount,
      platformConfig: platformConfigPDA,
      feeVaultTokenAccount: feeVaultTokenAccountPDA,
      previousHighestBid: null,
      nftTokenAccount: null,
      usdcMint: USDCMINT,
      bidder: bidderAccount,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      rent: SYSVAR_RENT_PUBKEY,
    })
    // .transaction();
    .instruction();

  const msg = new TransactionMessage({
    payerKey: bidderAccount,
    recentBlockhash: (await connection.getLatestBlockhash()).blockhash,
    instructions: [bidIx],
  });

  const tx = new VersionedTransaction(msg.compileToV0Message());

  const response = {
    type: "transaction",
    transaction: Buffer.from(tx.serialize()).toString("base64"),
  };

  return Response.json(response, { headers });
};
