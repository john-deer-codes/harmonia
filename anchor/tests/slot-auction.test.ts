// tests/slot-auction.test.ts
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Helm } from "../target/types/helm";
import { PublicKey, SystemProgram, Keypair } from "@solana/web3.js";
import { describe, it, beforeEach, beforeAll, expect } from "@jest/globals";
import * as path from "path";
import { readFileSync } from "fs";
import { homedir } from "os";
import {
  createAssociatedTokenAccount,
  getAssociatedTokenAddress,
  createMint,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";

describe("Helm - Slot Auction Tests", () => {
  // Configure the client to use the local cluster
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.Helm as Program<Helm>;

  // Common variables
  let owner: Keypair;
  let slotCreator: Keypair;
  let bidder1: Keypair;
  let bidder2: Keypair;
  let verificationAuthority: Keypair;
  let publisher: Keypair;

  // Token variables
  let usdcMint: PublicKey;
  let slotCreatorTokenAccount: PublicKey;
  let bidder1TokenAccount: PublicKey;
  let bidder2TokenAccount: PublicKey;

  // Account PDAs
  let twitterAccountPDA: PublicKey;
  let adminListPDA: PublicKey;
  let creatorListPDA: PublicKey;
  let slotPDA: PublicKey;
  let auctionPDA: PublicKey;
  let escrowPDA: PublicKey;
  let platformConfigPDA: PublicKey;
  let feeVaultTokenAccountPDA: PublicKey;

  // Twitter account data
  let twitterId: string;
  let twitterHandle: string;

  // Slot data
  let slotTime: number;
  let expectedEngagement: number;
  let maxRevisions: number;

  // Auction data
  let auctionTitle: string;
  let auctionDescription: string;
  let auctionCategory: string;
  let basePrice: anchor.BN;
  let auctionStartsAt: number;
  let auctionEndsAt: number;

  // Helper function to load verification authority keypair
  function loadVerificationAuthority() {
    try {
      const resolvedPath = path.resolve(
        "../harmjb4zeSp6WAfYnCZrUsmn7gFPzgFjWMJcjwYPq6K.json"
      );
      const loadedKeyBytes = Uint8Array.from(
        JSON.parse(readFileSync(resolvedPath, "utf8"))
      );
      return Keypair.fromSecretKey(loadedKeyBytes);
    } catch (error) {
      console.warn(
        "Could not load verification authority, generating a new one"
      );
      return Keypair.generate();
    }
  }

  // Initialize platform once before all tests
  beforeAll(async () => {
    verificationAuthority = loadVerificationAuthority();

    // Fund verification authority
    try {
      const signature = await provider.connection.requestAirdrop(
        verificationAuthority.publicKey,
        10 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);
    } catch (error) {
      console.warn("Failed to airdrop to verification authority:", error);
    }

    // Derive platform config PDA
    [platformConfigPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("platform-config")],
      program.programId
    );

    // Derive fee vault token account PDA
    [feeVaultTokenAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("fee-vault")],
      program.programId
    );

    // Create USDC mint (mock)
    const usdcMintKeypair = Keypair.generate();
    usdcMint = await createMint(
      provider.connection,
      verificationAuthority,
      verificationAuthority.publicKey,
      null,
      6, // 6 decimals for USDC
      usdcMintKeypair
    );

    // Try to initialize platform if it doesn't exist yet
    try {
      // Check if platform is already initialized
      await program.account.platformConfig.fetch(platformConfigPDA);
      console.log("Platform already initialized, skipping initialization");
    } catch (error) {
      // Platform not initialized, proceed with initialization
      console.log("Initializing platform...");
      try {
        await program.methods
          .initializePlatform(
            250, // fee_basis_points (2.5%)
            300, // min_auction_duration (5 minutes)
            1209600, // max_auction_duration (14 days)
            5 // min_bid_increment (5%)
          )
          .accountsPartial({
            platformConfig: platformConfigPDA,
            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            usdcMint: usdcMint,
            authority: verificationAuthority.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([verificationAuthority])
          .rpc();
        console.log("Platform initialized successfully");
      } catch (error) {
        console.error("Failed to initialize platform:", error);
        // Continue with tests even if initialization fails
        // as it might already be initialized in a previous run
      }
    }
  }, 30000);

  beforeEach(async () => {
    // Reset keypairs for each test
    owner = Keypair.generate();
    slotCreator = Keypair.generate();
    bidder1 = Keypair.generate();
    bidder2 = Keypair.generate();
    publisher = Keypair.generate();

    // Fund all accounts
    for (const account of [owner, slotCreator, bidder1, bidder2, publisher]) {
      const signature = await provider.connection.requestAirdrop(
        account.publicKey,
        10 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);
    }

    // Create token accounts
    slotCreatorTokenAccount = await createAssociatedTokenAccount(
      provider.connection,
      slotCreator,
      usdcMint,
      slotCreator.publicKey
    );
    bidder1TokenAccount = await createAssociatedTokenAccount(
      provider.connection,
      bidder1,
      usdcMint,
      bidder1.publicKey
    );
    bidder2TokenAccount = await createAssociatedTokenAccount(
      provider.connection,
      bidder2,
      usdcMint,
      bidder2.publicKey
    );

    // Mint some tokens to accounts
    await mintTo(
      provider.connection,
      verificationAuthority, // Using the auth who owns the mint
      usdcMint,
      slotCreatorTokenAccount,
      verificationAuthority.publicKey,
      1000000000 // 1000 USDC with 6 decimals
    );
    await mintTo(
      provider.connection,
      verificationAuthority,
      usdcMint,
      bidder1TokenAccount,
      verificationAuthority.publicKey,
      1000000000 // 1000 USDC
    );
    await mintTo(
      provider.connection,
      verificationAuthority,
      usdcMint,
      bidder2TokenAccount,
      verificationAuthority.publicKey,
      1000000000 // 1000 USDC
    );

    // Generate test data
    twitterId = Math.floor(Math.random() * 10000000000).toString();
    twitterHandle = "tester" + Math.floor(Math.random() * 10000).toString();

    // Future slot time (1 day ahead)
    slotTime = Math.floor(Date.now() / 1000) + 86400;
    expectedEngagement = 100; // 1% engagement rate
    maxRevisions = 3;

    // Auction data
    auctionTitle = "Test Auction";
    auctionDescription = "Test auction description";
    auctionCategory = "Promotion";
    basePrice = new anchor.BN(100000000); // 100 USDC with 6 decimals
    auctionStartsAt = Math.floor(Date.now() / 1000) + 300; // 5 minutes from now
    auctionEndsAt = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now

    // Derive PDAs
    [twitterAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("twitter-account"), Buffer.from(twitterId)],
      program.programId
    );
    [adminListPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("admin-list"), Buffer.from(twitterId)],
      program.programId
    );
    [creatorListPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("creator-list"), Buffer.from(twitterId)],
      program.programId
    );

    // Perform initial setup - Register Twitter account and verify
    try {
      // Register Twitter account
      await program.methods
        .registerTwitterAccount(twitterId, twitterHandle, 1)
        .accountsPartial({
          twitterAccount: twitterAccountPDA,
          adminList: adminListPDA,
          creatorList: creatorListPDA,
          owner: slotCreator.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([slotCreator])
        .rpc({ skipPreflight: false });
      console.log("Twitter account registered with ID:", twitterId);

      // Verify Twitter account
      await program.methods
        .verifyTwitterAccount()
        .accountsPartial({
          twitterAccount: twitterAccountPDA,
          authority: verificationAuthority.publicKey,
        })
        .signers([verificationAuthority])
        .rpc({ skipPreflight: false });
      console.log("Twitter account verified");

      // Derive slot PDA with the newly registered account
      [slotPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("content-slot"),
          twitterAccountPDA.toBuffer(),
          new anchor.BN(slotTime).toArrayLike(Buffer, "le", 8),
        ],
        program.programId
      );
    } catch (error) {
      console.error("Twitter account setup failed:", error);
      throw error;
    }
  }, 30000); // Extended timeout for setup

  describe("Slot Creation", () => {
    it("should successfully create a content slot", async () => {
      try {
        // Create a slot
        await program.methods
          .createSlot(
            new anchor.BN(slotTime),
            expectedEngagement,
            maxRevisions,
            null // No historical engagement
          )
          .accountsPartial({
            slot: slotPDA,
            twitterAccount: twitterAccountPDA,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc({ skipPreflight: false });

        // Fetch and verify the slot
        const slotAccount = await program.account.contentSlot.fetch(slotPDA);
        expect(slotAccount.twitterAccount.toString()).toBe(
          twitterAccountPDA.toString()
        );
        expect(slotAccount.owner.toString()).toBe(
          slotCreator.publicKey.toString()
        );
        expect(slotAccount.slotTime.toNumber()).toBe(slotTime);
        expect(slotAccount.expectedEngagement).toBe(expectedEngagement);
        expect(slotAccount.maxRevisions).toBe(maxRevisions);
        expect(slotAccount.status.available).toBeDefined();
      } catch (error) {
        console.error("Failed to create slot:", error);
        throw error;
      }
    });

    it("should fail when creating a slot with past time", async () => {
      // Create a past time (1 hour ago)
      const pastSlotTime = Math.floor(Date.now() / 1000) - 3600;

      // Derive the past slot PDA
      const [pastSlotPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("content-slot"),
          twitterAccountPDA.toBuffer(),
          new anchor.BN(pastSlotTime).toArrayLike(Buffer, "le", 8),
        ],
        program.programId
      );

      // Expect an error when trying to create a slot with past time
      try {
        await program.methods
          .createSlot(
            new anchor.BN(pastSlotTime),
            expectedEngagement,
            maxRevisions,
            null
          )
          .accountsPartial({
            slot: pastSlotPDA,
            twitterAccount: twitterAccountPDA,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // If we get here, the test should fail
        fail("Expected an error but slot creation succeeded");
      } catch (error) {
        // Verify that the error is related to past time
        expect((error as Error).toString()).toContain("SlotTimeInPast");
      }
    });

    it("should fail when non-owner tries to create a slot", async () => {
      // Generate a random non-owner user
      const nonOwner = Keypair.generate();

      // Fund the non-owner
      const signature = await provider.connection.requestAirdrop(
        nonOwner.publicKey,
        1 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);

      // Attempt to create slot with non-owner
      await expect(
        program.methods
          .createSlot(
            new anchor.BN(slotTime),
            expectedEngagement,
            maxRevisions,
            null
          )
          .accountsPartial({
            slot: slotPDA,
            twitterAccount: twitterAccountPDA,
            owner: nonOwner.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([nonOwner])
          .rpc()
      ).rejects.toThrow(/Unauthorized/);
    });
  });

  describe("Auction Creation and Management", () => {
    // Create a slot and initialize platform before each auction test
    beforeEach(async () => {
      try {
        // Create a slot first
        await program.methods
          .createSlot(
            new anchor.BN(slotTime),
            expectedEngagement,
            maxRevisions,
            null
          )
          .accountsPartial({
            slot: slotPDA,
            twitterAccount: twitterAccountPDA,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Check if platform already exists before initializing
        try {
          await program.account.platformConfig.fetch(platformConfigPDA);
          console.log("Platform already initialized, skipping initialization");
        } catch (e) {
          // Platform doesn't exist, initialize it
          await program.methods
            .initializePlatform(
              250, // fee_basis_points (2.5%)
              300, // min_auction_duration (5 minutes)
              1209600, // max_auction_duration (14 days)
              5 // min_bid_increment (5%)
            )
            .accountsPartial({
              platformConfig: platformConfigPDA,

              feeVaultTokenAccount: feeVaultTokenAccountPDA,
              usdcMint: usdcMint,
              authority: verificationAuthority.publicKey,
              tokenProgram: TOKEN_PROGRAM_ID,
              systemProgram: SystemProgram.programId,
              rent: anchor.web3.SYSVAR_RENT_PUBKEY,
            })
            .signers([verificationAuthority])
            .rpc();
        }

        // Derive auction PDA
        [auctionPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("slot-auction"), slotPDA.toBuffer()],
          program.programId
        );

        // Derive escrow token account PDA correctly based on the contract
        [escrowPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("escrow-token-account"), auctionPDA.toBuffer()],
          program.programId
        );

        // Get fee vault token account
        [feeVaultTokenAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("fee-vault")],
          program.programId
        );
      } catch (error) {
        console.error("Failed to setup for auction tests:", error);
        throw error;
      }
    });

    it("should successfully create an auction for a slot", async () => {
      try {
        // console.log("Slot PDA:", slotPDA.toString());
        // console.log("Auction PDA:", auctionPDA.toString());
        // console.log("Escrow PDA:", escrowPDA.toString());
        // console.log("Platform Config PDA:", platformConfigPDA.toString());
        // console.log("USDC Mint:", usdcMint.toString());
        // console.log("Slot Creator:", slotCreator.publicKey.toString());

        // Create auction
        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(auctionStartsAt),
            new anchor.BN(auctionEndsAt),
            false, // nft_required
            null // nft_collection
          )
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            escrow: escrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        // Fetch and verify auction
        const auctionAccount = await program.account.slotAuction.fetch(
          auctionPDA
        );
        expect(auctionAccount.slot.toString()).toBe(slotPDA.toString());
        expect(auctionAccount.creator.toString()).toBe(
          slotCreator.publicKey.toString()
        );
        expect(auctionAccount.basePrice.toString()).toBe(basePrice.toString());
        expect(auctionAccount.startsAt.toNumber()).toBe(auctionStartsAt);
        expect(auctionAccount.endsAt.toNumber()).toBe(auctionEndsAt);
        expect(auctionAccount.status.created).toBeDefined();
        expect(auctionAccount.highestBid.toNumber()).toBe(0);
        expect(auctionAccount.highestBidder).toBeNull();
        expect(auctionAccount.bidCount).toBe(0);

        // Fetch and verify slot status updated to auctioning
        const slotAccount = await program.account.contentSlot.fetch(slotPDA);
        expect(slotAccount.status.auctioning).toBeDefined();
        expect(slotAccount.currentAuction!.toString()).toBe(
          auctionPDA.toString()
        );
      } catch (error) {
        console.error("Failed to create auction:", error);
        throw error;
      }
    });

    it("should successfully activate an auction", async () => {
      try {
        // Create the auction first
        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(auctionStartsAt),
            new anchor.BN(auctionEndsAt),
            false,
            null
          )
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            escrow: escrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        // Activate the auction
        await program.methods
          .activateAuction()
          .accountsPartial({
            auction: auctionPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Fetch and verify auction status
        const auctionAccount = await program.account.slotAuction.fetch(
          auctionPDA
        );
        expect(auctionAccount.status.active).toBeDefined();
      } catch (error) {
        console.error("Failed to activate auction:", error);
        throw error;
      }
    });

    it("should successfully place a bid on an auction", async () => {
      // Derive bid PDA
      const [bidPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("bid"),
          auctionPDA.toBuffer(),
          bidder1.publicKey.toBuffer(),
        ],
        program.programId
      );
      try {
        // Set auction to start very soon (2 seconds from now)
        const auctionStartTime = Math.floor(Date.now() / 1000) + 2;

        // Create the auction
        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(auctionStartTime),
            new anchor.BN(auctionEndsAt),
            false,
            null
          )
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            escrow: escrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        // Activate the auction
        await program.methods
          .activateAuction()
          .accountsPartial({
            auction: auctionPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Wait for auction to actually start (3 seconds to be safe)
        console.log("Waiting for auction to start...");
        await new Promise((resolve) => setTimeout(resolve, 3000));
        console.log("Auction should now be started");

        // Place a bid
        const bidAmount = basePrice.mul(new anchor.BN(2)); // Double the base price
        await program.methods
          .placeBid(bidAmount)
          .accountsPartial({
            auction: auctionPDA,
            bid: bidPDA,
            escrow: escrowPDA,
            bidderTokenAccount: bidder1TokenAccount,
            platformConfig: platformConfigPDA,

            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            previousHighestBid: null,
            nftTokenAccount: null,
            usdcMint: usdcMint,
            bidder: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([bidder1])
          .rpc();

        // Fetch and verify bid
        const bidAccount = await program.account.bid.fetch(bidPDA);
        expect(bidAccount.auction.toString()).toBe(auctionPDA.toString());
        expect(bidAccount.bidder.toString()).toBe(bidder1.publicKey.toString());
        expect(bidAccount.amount.toString()).toBe(bidAmount.toString());
        expect(bidAccount.status.active).toBeDefined();

        // Verify auction state updated
        const updatedAuction = await program.account.slotAuction.fetch(
          auctionPDA
        );
        expect(updatedAuction.highestBid.toString()).toBe(bidAmount.toString());
        expect(updatedAuction.highestBidder!.toString()).toBe(
          bidder1.publicKey.toString()
        );
        expect(updatedAuction.bidCount).toBe(1);
      } catch (error) {
        console.error("Failed to place bid:", error);
        throw error;
      }
    }, 10000); // Extend timeout to 10 seconds to accommodate the waiting

    it("should successfully outbid a previous bid", async () => {
      // Create a new unique slot for this test
      const newSlotTime =
        Math.floor(Date.now() / 1000) +
        86400 +
        Math.floor(Math.random() * 1000);
      const [newSlotPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("content-slot"),
          twitterAccountPDA.toBuffer(),
          new anchor.BN(newSlotTime).toArrayLike(Buffer, "le", 8),
        ],
        program.programId
      );

      // Create the new slot first
      await program.methods
        .createSlot(
          new anchor.BN(newSlotTime),
          expectedEngagement,
          maxRevisions,
          null
        )
        .accountsPartial({
          slot: newSlotPDA,
          twitterAccount: twitterAccountPDA,
          owner: slotCreator.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([slotCreator])
        .rpc();

      // Now derive a new auction PDA for this slot
      const [newAuctionPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("slot-auction"), newSlotPDA.toBuffer()],
        program.programId
      );

      // And a new escrow PDA
      const [newEscrowPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("escrow-token-account"), newAuctionPDA.toBuffer()],
        program.programId
      );

      // Derive bid PDAs
      const [bidder1BidPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("bid"),
          newAuctionPDA.toBuffer(),
          bidder1.publicKey.toBuffer(),
        ],
        program.programId
      );

      const [bidder2BidPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("bid"),
          newAuctionPDA.toBuffer(),
          bidder2.publicKey.toBuffer(),
        ],
        program.programId
      );

      try {
        // Set auction to start in the future (5 seconds from now)
        const auctionStartTime = Math.floor(Date.now() / 1000) + 5;
        // End time at least 10 minutes after start time
        const auctionEndTime = auctionStartTime + 600;

        // Create auction
        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(auctionStartTime),
            new anchor.BN(auctionEndTime),
            false,
            null
          )
          .accountsPartial({
            slot: newSlotPDA,
            auction: newAuctionPDA,
            escrow: newEscrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        // Activate the auction
        await program.methods
          .activateAuction()
          .accountsPartial({
            auction: newAuctionPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Wait for auction to start
        console.log("Waiting for auction to start...");
        await new Promise((resolve) => setTimeout(resolve, 6000)); // Wait 6 seconds
        console.log("Auction should now be started");

        // Place first bid
        const firstBidAmount = basePrice;
        await program.methods
          .placeBid(firstBidAmount)
          .accountsPartial({
            auction: newAuctionPDA,
            bid: bidder1BidPDA,
            escrow: newEscrowPDA,
            bidderTokenAccount: bidder1TokenAccount,
            platformConfig: platformConfigPDA,

            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            previousHighestBid: null,
            nftTokenAccount: null,
            usdcMint: usdcMint,
            bidder: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([bidder1])
          .rpc();

        // Place second (higher) bid
        const secondBidAmount = firstBidAmount.mul(new anchor.BN(2));
        await program.methods
          .placeBid(secondBidAmount)
          .accountsPartial({
            auction: newAuctionPDA,
            bid: bidder2BidPDA,
            escrow: newEscrowPDA,
            bidderTokenAccount: bidder2TokenAccount,
            platformConfig: platformConfigPDA,

            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            previousHighestBid: bidder1BidPDA,
            nftTokenAccount: null,
            usdcMint: usdcMint,
            bidder: bidder2.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([bidder2])
          .rpc();

        // Verify previous bid status updated to outbid
        const bidder1Account = await program.account.bid.fetch(bidder1BidPDA);
        expect(bidder1Account.status.outbid).toBeDefined();

        // Verify new highest bid
        const bidder2Account = await program.account.bid.fetch(bidder2BidPDA);
        expect(bidder2Account.status.active).toBeDefined();

        // Verify auction state
        const auctionAccount = await program.account.slotAuction.fetch(
          newAuctionPDA
        );
        expect(auctionAccount.highestBid.toString()).toBe(
          secondBidAmount.toString()
        );
        expect(auctionAccount.highestBidder!.toString()).toBe(
          bidder2.publicKey.toString()
        );
        expect(auctionAccount.bidCount).toBe(2);
      } catch (error) {
        console.error("Failed outbid test:", error);
        throw error;
      }
    }, 20000); // Extended timeout for waiting

    it("should successfully end an auction", async () => {
      // Create a new unique slot for this test
      const newSlotTime =
        Math.floor(Date.now() / 1000) +
        86400 +
        Math.floor(Math.random() * 1000);
      const [newSlotPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("content-slot"),
          twitterAccountPDA.toBuffer(),
          new anchor.BN(newSlotTime).toArrayLike(Buffer, "le", 8),
        ],
        program.programId
      );

      // Create the new slot first
      await program.methods
        .createSlot(
          new anchor.BN(newSlotTime),
          expectedEngagement,
          maxRevisions,
          null
        )
        .accountsPartial({
          slot: newSlotPDA,
          twitterAccount: twitterAccountPDA,
          owner: slotCreator.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([slotCreator])
        .rpc();

      // Now derive a new auction PDA for this slot
      const [newAuctionPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("slot-auction"), newSlotPDA.toBuffer()],
        program.programId
      );

      // And a new escrow PDA
      const [newEscrowPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("escrow-token-account"), newAuctionPDA.toBuffer()],
        program.programId
      );

      // Derive bid PDA
      const [bidPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("bid"),
          newAuctionPDA.toBuffer(),
          bidder1.publicKey.toBuffer(),
        ],
        program.programId
      );

      try {
        // Set auction to start 5 seconds in the future
        const auctionStartTime = Math.floor(Date.now() / 1000) + 5;
        // End time 10 seconds after start (exceeds min duration of 10 seconds)
        const auctionEndTime = auctionStartTime + 10;

        // Create auction with valid timeframe
        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(auctionStartTime),
            new anchor.BN(auctionEndTime),
            false,
            null
          )
          .accountsPartial({
            slot: newSlotPDA,
            auction: newAuctionPDA,
            escrow: newEscrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        // Activate the auction
        await program.methods
          .activateAuction()
          .accountsPartial({
            auction: newAuctionPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Wait for auction to start
        console.log("Waiting for auction to start...");
        await new Promise((resolve) => setTimeout(resolve, 6000)); // Wait 6 seconds
        console.log("Auction should now be started");

        // Place a bid
        const bidAmount = basePrice;
        await program.methods
          .placeBid(bidAmount)
          .accountsPartial({
            auction: newAuctionPDA,
            bid: bidPDA,
            escrow: newEscrowPDA,
            bidderTokenAccount: bidder1TokenAccount,
            platformConfig: platformConfigPDA,

            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            previousHighestBid: null,
            nftTokenAccount: null,
            usdcMint: usdcMint,
            bidder: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([bidder1])
          .rpc();

        // Wait for auction to end
        console.log("Waiting for auction to end...");
        await new Promise((resolve) => setTimeout(resolve, 10000)); // Wait 10 more seconds
        console.log("Auction should now be ended");

        // Get creator's token account balance before auction end
        const beforeBalance = await provider.connection.getTokenAccountBalance(
          slotCreatorTokenAccount
        );

        // End auction
        await program.methods
          .endAuction()
          .accountsPartial({
            auction: newAuctionPDA,
            slot: newSlotPDA,
            escrow: newEscrowPDA,
            ownerTokenAccount: slotCreatorTokenAccount,
            winningBid: bidPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([slotCreator])
          .rpc();

        // Verify auction status
        const auctionAccount = await program.account.slotAuction.fetch(
          newAuctionPDA
        );
        expect(auctionAccount.status.completed).toBeDefined();

        // Verify slot status
        const slotAccount = await program.account.contentSlot.fetch(newSlotPDA);
        expect(slotAccount.status.sold).toBeDefined();

        // Verify bid status
        const bidAccount = await program.account.bid.fetch(bidPDA);
        expect(bidAccount.status.won).toBeDefined();

        // Verify creator received payment
        const afterBalance = await provider.connection.getTokenAccountBalance(
          slotCreatorTokenAccount
        );
        const balanceDiff =
          parseInt(afterBalance.value.amount) -
          parseInt(beforeBalance.value.amount);
        expect(balanceDiff).toBe(bidAmount.toNumber());
      } catch (error) {
        console.error("Failed to end auction:", error);
        throw error;
      }
    }, 30000); // Extended timeout for waiting

    it("should successfully cancel an auction with no bids", async () => {
      // Create a new unique slot for this test
      const newSlotTime =
        Math.floor(Date.now() / 1000) +
        86400 +
        Math.floor(Math.random() * 1000);
      const [newSlotPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("content-slot"),
          twitterAccountPDA.toBuffer(),
          new anchor.BN(newSlotTime).toArrayLike(Buffer, "le", 8),
        ],
        program.programId
      );

      // Create the new slot first
      await program.methods
        .createSlot(
          new anchor.BN(newSlotTime),
          expectedEngagement,
          maxRevisions,
          null
        )
        .accountsPartial({
          slot: newSlotPDA,
          twitterAccount: twitterAccountPDA,
          owner: slotCreator.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([slotCreator])
        .rpc();

      // Now derive a new auction PDA for this slot
      const [newAuctionPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("slot-auction"), newSlotPDA.toBuffer()],
        program.programId
      );

      // And a new escrow PDA
      const [newEscrowPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("escrow-token-account"), newAuctionPDA.toBuffer()],
        program.programId
      );

      try {
        // Set auction to start 5 seconds in the future
        const auctionStartTime = Math.floor(Date.now() / 1000) + 5;
        // End time at least 10 minutes after start time
        const auctionEndTime = auctionStartTime + 11;

        // Create auction with valid timeframe
        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(auctionStartTime),
            new anchor.BN(auctionEndTime),
            false,
            null
          )
          .accountsPartial({
            slot: newSlotPDA,
            auction: newAuctionPDA,
            escrow: newEscrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        // Activate the auction
        await program.methods
          .activateAuction()
          .accountsPartial({
            auction: newAuctionPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Cancel auction (can be done even if auction is active if no bids placed)
        await program.methods
          .cancelAuction()
          .accountsPartial({
            auction: newAuctionPDA,
            slot: newSlotPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Verify auction status
        const auctionAccount = await program.account.slotAuction.fetch(
          newAuctionPDA
        );
        expect(auctionAccount.status.cancelled).toBeDefined();

        // Verify slot status returned to available
        const slotAccount = await program.account.contentSlot.fetch(newSlotPDA);
        expect(slotAccount.status.available).toBeDefined();
      } catch (error) {
        console.error("Failed to cancel auction:", error);
        throw error;
      }
    });
  });

  describe("Content Delivery and Revision", () => {
    let contentPDA: PublicKey;
    let contentDeliveryPDA: PublicKey;
    let revisionCounterPDA: PublicKey;
    let revisionRequestPDA: PublicKey;

    const contentHash = Buffer.from(
      Array.from({ length: 32 }, () => Math.floor(Math.random() * 256))
    );
    const contentURI =
      "https://example.com/content/" +
      Math.random().toString(36).substring(2, 15);

    // Set up auction with a winner before each test
    beforeEach(async () => {
      try {
        // Create a slot
        await program.methods
          .createSlot(
            new anchor.BN(slotTime),
            expectedEngagement,
            maxRevisions,
            // tags,
            null
          )
          .accountsPartial({
            slot: slotPDA,
            twitterAccount: twitterAccountPDA,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Derive auction PDA
        [auctionPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("slot-auction"), slotPDA.toBuffer()],
          program.programId
        );

        // Derive escrow token account PDA
        [escrowPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("escrow-token-account"), auctionPDA.toBuffer()],
          program.programId
        );

        // Create and activate auction (with appropriate timestamps)
        const now = Math.floor(Date.now() / 1000);
        // Start time 3 seconds in the future
        const startTime = now + 3;
        // End time 15 seconds later (meets minimum duration)
        const endTime = startTime + 11;

        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(startTime),
            new anchor.BN(endTime),
            false,
            null
          )
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            escrow: escrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        await program.methods
          .activateAuction()
          .accountsPartial({
            auction: auctionPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Derive bid PDA
        const [bidPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("bid"),
            auctionPDA.toBuffer(),
            bidder1.publicKey.toBuffer(),
          ],
          program.programId
        );

        // Wait for auction to start
        console.log("Waiting for auction to start...");
        await new Promise((resolve) => setTimeout(resolve, 4000)); // Wait 4 seconds

        // Place a bid
        await program.methods
          .placeBid(basePrice)
          .accountsPartial({
            auction: auctionPDA,
            bid: bidPDA,
            escrow: escrowPDA,
            bidderTokenAccount: bidder1TokenAccount,
            platformConfig: platformConfigPDA,

            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            previousHighestBid: null,
            nftTokenAccount: null,
            usdcMint: usdcMint,
            bidder: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([bidder1])
          .rpc();

        // Wait for auction to end
        console.log("Waiting for auction to end...");
        await new Promise((resolve) => setTimeout(resolve, 10000));

        // End auction
        await program.methods
          .endAuction()
          .accountsPartial({
            auction: auctionPDA,
            slot: slotPDA,
            escrow: escrowPDA,
            ownerTokenAccount: slotCreatorTokenAccount,
            winningBid: bidPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
          })
          .signers([slotCreator])
          .rpc();

        // Create content for the slot
        [contentPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("content"),
            twitterAccountPDA.toBuffer(),
            slotCreator.publicKey.toBuffer(),
            contentHash,
          ],
          program.programId
        );

        await program.methods
          .createContent(
            { tweet: {} },
            Array.from(contentHash),
            contentURI,
            null
          )
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            author: slotCreator.publicKey,
            slot: slotPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Derive content delivery PDA
        [contentDeliveryPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("content-delivery"), auctionPDA.toBuffer()],
          program.programId
        );

        // Derive revision counter PDA
        [revisionCounterPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("revision-counter"), slotPDA.toBuffer()],
          program.programId
        );

        // Verify slot is in "sold" state
        const slotAccount = await program.account.contentSlot.fetch(slotPDA);
        expect(slotAccount.status.sold).toBeDefined();
      } catch (error) {
        console.error("Failed to set up content delivery tests:", error);
        throw error;
      }
    }, 30000);

    it("should successfully deliver content for a slot", async () => {
      try {
        // Deliver content
        await program.methods
          .deliverContent()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            content: contentPDA,
            contentDelivery: contentDeliveryPDA,
            creator: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Verify content delivery
        const deliveryAccount = await program.account.contentDelivery.fetch(
          contentDeliveryPDA
        );

        expect(deliveryAccount.slot.toString()).toBe(slotPDA.toString());
        expect(deliveryAccount.auction.toString()).toBe(auctionPDA.toString());
        expect(deliveryAccount.creator.toString()).toBe(
          slotCreator.publicKey.toString()
        );
        expect(deliveryAccount.winner.toString()).toBe(
          bidder1.publicKey.toString()
        );
        expect(deliveryAccount.content.toString()).toBe(contentPDA.toString());
        expect(deliveryAccount.status.submitted).toBeDefined();
        expect(deliveryAccount.submittedAt).not.toBeNull();
      } catch (error) {
        console.error("Failed to deliver content:", error);
        throw error;
      }
    }, 30000);

    it("should successfully confirm delivered content", async () => {
      try {
        // First deliver content
        await program.methods
          .deliverContent()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            content: contentPDA,
            contentDelivery: contentDeliveryPDA,
            creator: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Confirm delivery
        await program.methods
          .confirmDelivery(true) // accept = true
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            contentDelivery: contentDeliveryPDA,
            winner: bidder1.publicKey,
          })
          .signers([bidder1])
          .rpc();

        // Verify delivery accepted
        const deliveryAccount = await program.account.contentDelivery.fetch(
          contentDeliveryPDA
        );
        expect(deliveryAccount.status.accepted).toBeDefined();
        expect(deliveryAccount.resolvedAt).not.toBeNull();

        // Verify slot status updated to completed
        const slotAccount = await program.account.contentSlot.fetch(slotPDA);
        expect(slotAccount.status.completed).toBeDefined();
      } catch (error) {
        console.error("Failed to confirm delivery:", error);
        throw error;
      }
    }, 30000);

    it("should successfully request a revision for delivered content", async () => {
      // Derive revision request PDA
      [revisionRequestPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("revision"),
          auctionPDA.toBuffer(),
          new Uint8Array([1]), // Revision #1
        ],
        program.programId
      );
      try {
        // First deliver content
        await program.methods
          .deliverContent()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            content: contentPDA,
            contentDelivery: contentDeliveryPDA,
            creator: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Request revision
        const revisionDescription = "Please modify the content to include XYZ";
        await program.methods
          .requestRevision(revisionDescription, 1) // Pass revision number 1
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            revisionRequest: revisionRequestPDA,
            revisionCounter: revisionCounterPDA,
            content: contentPDA,
            requester: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([bidder1])
          .rpc();

        // Verify revision request
        const revisionAccount = await program.account.revisionRequest.fetch(
          revisionRequestPDA
        );
        expect(revisionAccount.slot.toString()).toBe(slotPDA.toString());
        expect(revisionAccount.auction.toString()).toBe(auctionPDA.toString());
        expect(revisionAccount.requester.toString()).toBe(
          bidder1.publicKey.toString()
        );
        expect(revisionAccount.description).toBe(revisionDescription);
        expect(revisionAccount.revisionStatus.pending).toBeDefined();

        // Verify revision counter
        const counterAccount = await program.account.revisionCounter.fetch(
          revisionCounterPDA
        );
        expect(counterAccount.slot.toString()).toBe(slotPDA.toString());
        expect(counterAccount.count).toBe(1);
      } catch (error) {
        console.error("Failed to request revision:", error);
        throw error;
      }
    }, 30000);

    it("should successfully complete a revision", async () => {
      // Derive revision request PDA
      [revisionRequestPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("revision"),
          auctionPDA.toBuffer(),
          new Uint8Array([1]), // Revision #1
        ],
        program.programId
      );
      try {
        // First deliver content
        await program.methods
          .deliverContent()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            content: contentPDA,
            contentDelivery: contentDeliveryPDA,
            creator: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Request revision
        await program.methods
          .requestRevision("Please modify the content", 1) // Pass revision number 1
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            revisionRequest: revisionRequestPDA,
            revisionCounter: revisionCounterPDA,
            content: contentPDA,
            requester: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([bidder1])
          .rpc();

        // Complete revision
        await program.methods
          .completeRevision()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            revisionRequest: revisionRequestPDA,
            creator: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Verify revision status
        const revisionAccount = await program.account.revisionRequest.fetch(
          revisionRequestPDA
        );
        expect(revisionAccount.revisionStatus.completed).toBeDefined();
        expect(revisionAccount.completedAt).not.toBeNull();
      } catch (error) {
        console.error("Failed to complete revision:", error);
        throw error;
      }
    }, 30000);

    it("should fail when exceeding max revisions", async () => {
      // Define PDAs for multiple revisions
      const revisionPDAs = [];
      for (let i = 1; i <= maxRevisions + 1; i++) {
        const [revisionPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("revision"), auctionPDA.toBuffer(), new Uint8Array([i])],
          program.programId
        );
        revisionPDAs.push(revisionPDA);
      }
      try {
        // First deliver content
        await program.methods
          .deliverContent()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            content: contentPDA,
            contentDelivery: contentDeliveryPDA,
            creator: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Request revisions up to the maximum
        for (let i = 0; i < maxRevisions; i++) {
          const revisionNumber = i + 1; // Revision numbers start at 1
          await program.methods
            .requestRevision(
              `Revision request ${revisionNumber}`,
              revisionNumber
            )
            .accountsPartial({
              slot: slotPDA,
              auction: auctionPDA,
              revisionRequest: revisionPDAs[i],
              revisionCounter: revisionCounterPDA,
              content: contentPDA,
              requester: bidder1.publicKey,
              systemProgram: SystemProgram.programId,
            })
            .signers([bidder1])
            .rpc();

          // Complete each revision
          await program.methods
            .completeRevision()
            .accountsPartial({
              slot: slotPDA,
              auction: auctionPDA,
              revisionRequest: revisionPDAs[i],
              creator: slotCreator.publicKey,
            })
            .signers([slotCreator])
            .rpc();
        }

        // Verify we've used maxRevisions
        const counterAccount = await program.account.revisionCounter.fetch(
          revisionCounterPDA
        );
        expect(counterAccount.count).toBe(maxRevisions);

        // Try to exceed max revisions (should fail)
        await expect(
          program.methods
            .requestRevision("One too many revisions", maxRevisions + 1)
            .accountsPartial({
              slot: slotPDA,
              auction: auctionPDA,
              revisionRequest: revisionPDAs[maxRevisions],
              revisionCounter: revisionCounterPDA,
              content: contentPDA,
              requester: bidder1.publicKey,
              systemProgram: SystemProgram.programId,
            })
            .signers([bidder1])
            .rpc()
        ).rejects.toThrow(/MaxRevisionsReached/);
      } catch (error) {
        if (!(error as Error).toString().includes("MaxRevisionsReached")) {
          console.error("Unexpected error in max revisions test:", error);
          throw error;
        }
      }
    }, 30000);
  });
  describe("Full Slot Auction Lifecycle", () => {
    it("should successfully complete a full slot auction lifecycle", async () => {
      try {
        // 1. Create a slot
        await program.methods
          .createSlot(
            new anchor.BN(slotTime),
            expectedEngagement,
            maxRevisions,
            null // No historical engagement
          )
          .accountsPartial({
            slot: slotPDA,
            twitterAccount: twitterAccountPDA,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // Verify slot created
        let slotAccount = await program.account.contentSlot.fetch(slotPDA);
        expect(slotAccount.status.available).toBeDefined();

        // 2. Create auction
        [auctionPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("slot-auction"), slotPDA.toBuffer()],
          program.programId
        );

        // Derive escrow token account PDA
        [escrowPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("escrow-token-account"), auctionPDA.toBuffer()],
          program.programId
        );

        // Create auction with appropriate timestamps
        const now = Math.floor(Date.now() / 1000);
        // Start time 3 seconds in the future
        const startTime = now + 3;
        // End time 11 seconds later (meets minimum duration)
        const endTime = startTime + 11;

        await program.methods
          .createAuction(
            auctionTitle,
            auctionDescription,
            auctionCategory,
            basePrice,
            new anchor.BN(startTime),
            new anchor.BN(endTime),
            false, // nft_required
            null // nft_collection
          )
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            escrow: escrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([slotCreator])
          .rpc();

        // 3. Activate auction
        await program.methods
          .activateAuction()
          .accountsPartial({
            auction: auctionPDA,
            owner: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // 4. Place bids
        const [bidder1BidPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("bid"),
            auctionPDA.toBuffer(),
            bidder1.publicKey.toBuffer(),
          ],
          program.programId
        );

        // Wait for auction to start
        console.log("Waiting for auction to start...");
        await new Promise((resolve) => setTimeout(resolve, 4000)); // Wait 4 seconds

        // Place a bid
        await program.methods
          .placeBid(basePrice)
          .accountsPartial({
            auction: auctionPDA,
            bid: bidder1BidPDA,
            escrow: escrowPDA,
            bidderTokenAccount: bidder1TokenAccount,
            platformConfig: platformConfigPDA,
            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            previousHighestBid: null,
            nftTokenAccount: null,
            usdcMint: usdcMint,
            bidder: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([bidder1])
          .rpc();

        // Wait for auction to end
        console.log("Waiting for auction to end...");
        await new Promise((resolve) => setTimeout(resolve, 11000)); // Wait 11 seconds

        // 5. End auction
        await program.methods
          .endAuction()
          .accountsPartial({
            auction: auctionPDA,
            slot: slotPDA,
            escrow: escrowPDA,
            ownerTokenAccount: slotCreatorTokenAccount,
            winningBid: bidder1BidPDA,
            usdcMint: usdcMint,
            owner: slotCreator.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([slotCreator])
          .rpc();

        // Verify auction ended and slot sold
        slotAccount = await program.account.contentSlot.fetch(slotPDA);
        expect(slotAccount.status.sold).toBeDefined();

        // 6. Create content for delivery
        const contentHash = Buffer.from(
          Array.from({ length: 32 }, () => Math.floor(Math.random() * 256))
        );
        const contentURI = "https://example.com/finalcontent";

        const [contentPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("content"),
            twitterAccountPDA.toBuffer(),
            slotCreator.publicKey.toBuffer(),
            contentHash,
          ],
          program.programId
        );

        await program.methods
          .createContent(
            { tweet: {} },
            Array.from(contentHash),
            contentURI,
            null
          )
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            author: slotCreator.publicKey,
            slot: slotPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // 7. Deliver content
        const [contentDeliveryPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("content-delivery"), auctionPDA.toBuffer()],
          program.programId
        );

        await program.methods
          .deliverContent()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            content: contentPDA,
            contentDelivery: contentDeliveryPDA,
            creator: slotCreator.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([slotCreator])
          .rpc();

        // 8. Request revision
        const [revisionCounterPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("revision-counter"), slotPDA.toBuffer()],
          program.programId
        );

        const [revisionRequestPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("revision"),
            auctionPDA.toBuffer(),
            new Uint8Array([1]), // Revision #1
          ],
          program.programId
        );

        await program.methods
          .requestRevision("Please make the text more engaging", 1) // Added revision number parameter
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            revisionRequest: revisionRequestPDA,
            revisionCounter: revisionCounterPDA,
            content: contentPDA,
            requester: bidder1.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([bidder1])
          .rpc();

        // 9. Complete revision
        await program.methods
          .completeRevision()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            revisionRequest: revisionRequestPDA,
            creator: slotCreator.publicKey,
          })
          .signers([slotCreator])
          .rpc();

        // Verify revision completed
        const revisionAccount = await program.account.revisionRequest.fetch(
          revisionRequestPDA
        );
        expect(revisionAccount.revisionStatus.completed).toBeDefined();

        // 10. Confirm delivery
        await program.methods
          .confirmDelivery(true) // accept = true
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            contentDelivery: contentDeliveryPDA,
            winner: bidder1.publicKey,
          })
          .signers([bidder1])
          .rpc();

        // Verify final state - content delivery accepted and slot completed
        const deliveryAccount = await program.account.contentDelivery.fetch(
          contentDeliveryPDA
        );
        expect(deliveryAccount.status.accepted).toBeDefined();

        slotAccount = await program.account.contentSlot.fetch(slotPDA);
        expect(slotAccount.status.completed).toBeDefined();
      } catch (error) {
        console.error("Full lifecycle test failed:", error);
        throw error;
      }
    }, 30000); // Extended timeout for the full lifecycle test
  });
});
