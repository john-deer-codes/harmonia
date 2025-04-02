// tests/campaign-management.test.ts
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Helm } from "../target/types/helm";
import {
  PublicKey,
  SystemProgram,
  Keypair,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  createMint,
} from "@solana/spl-token";
import { describe, it, beforeEach, expect } from "@jest/globals";
import * as path from "path";
import { readFileSync } from "fs";
import { homedir } from "os";

function loadKeypairFromFile(filePath: string): Keypair {
  const resolvedPath = path.resolve(
    filePath.startsWith("~") ? filePath.replace("~", homedir()) : filePath
  );
  const loadedKeyBytes = Uint8Array.from(
    JSON.parse(readFileSync(resolvedPath, "utf8"))
  );
  return Keypair.fromSecretKey(loadedKeyBytes);
}

// Helper function to generate PDAs for a campaign
function deriveCampaignPDAs(
  programId: PublicKey,
  twitterId: string,
  campaignId: string
) {
  const [campaignPDA] = PublicKey.findProgramAddressSync(
    [Buffer.from("campaign"), Buffer.from(twitterId), Buffer.from(campaignId)],
    programId
  );

  const [campaignEscrowPDA] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("campaign-escrow"),
      Buffer.from(twitterId),
      Buffer.from(campaignId),
    ],
    programId
  );

  const [escrowTokenAccount] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("escrow-token-account"),
      Buffer.from(twitterId),
      Buffer.from(campaignId),
    ],
    programId
  );

  return { campaignPDA, campaignEscrowPDA, escrowTokenAccount };
}

describe("Helm - Campaign Management Tests", () => {
  // Configure the client to use the local cluster
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.Helm as Program<Helm>;

  // Common variables
  let brandWallet: Keypair;
  let creator1: Keypair;
  let creator2: Keypair;
  let owner: Keypair;
  let disputeAuthority: Keypair;
  let verificationAuthority: Keypair;
  let payer: Keypair;

  // Token accounts
  let usdcMint: PublicKey;
  let brandTokenAccount: PublicKey;
  let creator1TokenAccount: PublicKey;
  let creator2TokenAccount: PublicKey;

  // Twitter-related PDAs
  let twitterAccountPDA: PublicKey;
  let adminListPDA: PublicKey;
  let creatorListPDA: PublicKey;

  // Campaign data
  let twitterId: string;
  let twitterHandle: string;
  let requiredApprovals: number;
  let campaignId: string;
  let configHash: string;
  let creator1Id: string;
  let creator2Id: string;

  beforeEach(async () => {
    // Reset keypairs for each test
    creator1 = Keypair.generate();
    creator2 = Keypair.generate();
    owner = Keypair.generate();
    brandWallet = owner;
    payer = Keypair.generate(); // For token creation and funding

    // Load verification and dispute authorities from file or generate new ones
    try {
      const authKeyPath = "../harmjb4zeSp6WAfYnCZrUsmn7gFPzgFjWMJcjwYPq6K.json";
      verificationAuthority = loadKeypairFromFile(authKeyPath);
      disputeAuthority = verificationAuthority; // Same keypair is used for both
    } catch (error) {
      console.log(error);
      console.error(" i had to generate a random keypair");
      // If file not found, generate a new keypair
      verificationAuthority = Keypair.generate();
      disputeAuthority = verificationAuthority;
    }

    // Fund all accounts
    const accounts = [
      brandWallet,
      creator1,
      creator2,
      owner,
      payer,
      verificationAuthority,
    ];
    for (const account of accounts) {
      const signature = await provider.connection.requestAirdrop(
        account.publicKey,
        5 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);
    }

    // Generate unique test data
    twitterId = Math.floor(Math.random() * 10000000000).toString();
    twitterHandle = "brand" + Math.floor(Math.random() * 10000).toString();
    requiredApprovals = 1;
    campaignId = "campaign" + Date.now().toString();
    configHash = Buffer.from(
      Array.from({ length: 32 }, () => Math.floor(Math.random() * 256))
    ).toString("hex");
    creator1Id = Date.now().toString() + "1";
    creator2Id = Date.now().toString() + "2";

    // Find Twitter-related PDAs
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

    // Create USDC mint
    usdcMint = await createMint(
      provider.connection,
      payer,
      payer.publicKey,
      payer.publicKey,
      6
    );

    // Create token accounts for brand and creators
    brandTokenAccount = await getAssociatedTokenAddress(
      usdcMint,
      brandWallet.publicKey
    );
    creator1TokenAccount = await getAssociatedTokenAddress(
      usdcMint,
      creator1.publicKey
    );
    creator2TokenAccount = await getAssociatedTokenAddress(
      usdcMint,
      creator2.publicKey
    );

    // Create ATA for brand
    const brandATATx = new anchor.web3.Transaction().add(
      createAssociatedTokenAccountInstruction(
        payer.publicKey,
        brandTokenAccount,
        brandWallet.publicKey,
        usdcMint
      )
    );
    await provider.sendAndConfirm(brandATATx, [payer]);

    // Create ATAs for creators
    const creatorsATATx = new anchor.web3.Transaction();
    creatorsATATx.add(
      createAssociatedTokenAccountInstruction(
        payer.publicKey,
        creator1TokenAccount,
        creator1.publicKey,
        usdcMint
      )
    );
    creatorsATATx.add(
      createAssociatedTokenAccountInstruction(
        payer.publicKey,
        creator2TokenAccount,
        creator2.publicKey,
        usdcMint
      )
    );
    await provider.sendAndConfirm(creatorsATATx, [payer]);

    // Mint some tokens to brand wallet
    const mintTx = new anchor.web3.Transaction().add(
      createMintToInstruction(
        usdcMint,
        brandTokenAccount,
        payer.publicKey,
        1000000000 // 1000 USDC
      )
    );
    await provider.sendAndConfirm(mintTx, [payer]);

    // Set up Twitter account
    // 1. Register Twitter account
    await program.methods
      .registerTwitterAccount(twitterId, twitterHandle, requiredApprovals)
      .accountsPartial({
        twitterAccount: twitterAccountPDA,
        adminList: adminListPDA,
        creatorList: creatorListPDA,
        owner: owner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc();

    // 2. Verify Twitter account
    await program.methods
      .verifyTwitterAccount()
      .accountsPartial({
        twitterAccount: twitterAccountPDA,
        authority: verificationAuthority.publicKey,
      })
      .signers([verificationAuthority])
      .rpc();
  }, 30000);

  describe("Campaign Creation", () => {
    it("should successfully create a campaign with escrow", async () => {
      // Campaign date parameters (in seconds)
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600; // 1 hour in the future
      const endDate = currentTime + 86400; // 1 day in the future
      const totalBudget = new anchor.BN(100000000); // 100 USDC with 6 decimals

      // Get PDAs for this specific campaign
      const { campaignPDA, campaignEscrowPDA, escrowTokenAccount } =
        deriveCampaignPDAs(program.programId, twitterId, campaignId);

      try {
        await program.methods
          .createCampaignWithEscrow(
            campaignId,
            configHash,
            new anchor.BN(startDate),
            new anchor.BN(endDate),
            totalBudget
          )
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: escrowTokenAccount,
            usdcMint: usdcMint,
            brandWallet: brandWallet.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc({ skipPreflight: false });
      } catch (error) {
        console.error(" failed to create campaign because: ");
        console.log(error);
        throw error; // Re-throw to fail the test
      }

      // Verify campaign was created
      const campaign = await program.account.campaign.fetch(campaignPDA);
      expect(campaign.campaignId).toBe(campaignId);
      expect(campaign.configHash).toBe(configHash);
      expect(campaign.twitterAccount.toString()).toBe(
        twitterAccountPDA.toString()
      );
      expect(campaign.startDate.toNumber()).toBe(startDate);
      expect(campaign.endDate.toNumber()).toBe(endDate);
      expect(campaign.status).toEqual({ active: {} });

      // Verify campaign escrow was initialized
      const campaignEscrow = await program.account.campaignEscrow.fetch(
        campaignEscrowPDA
      );
      expect(campaignEscrow.campaign.toString()).toBe(campaignPDA.toString());
      expect(campaignEscrow.campaignId).toBe(campaignId);
      expect(campaignEscrow.totalFunds.toNumber()).toBe(totalBudget.toNumber());
      expect(campaignEscrow.brandWallet.toString()).toBe(
        brandWallet.publicKey.toString()
      );
      expect(campaignEscrow.remainingFunds.toNumber()).toBe(
        totalBudget.toNumber()
      );
    });

    it("should fail when creating a campaign with invalid dates", async () => {
      // Campaign with invalid date parameters (end date before start date)
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600; // 1 hour in the future
      const endDate = currentTime + 1800; // 30 minutes in the future (before start date)
      const totalBudget = new anchor.BN(100000000); // 100 USDC

      // Create a unique campaign ID for this test
      const invalidCampaignId = campaignId + "_invalid";

      // Get PDAs for this specific campaign
      const { campaignPDA, campaignEscrowPDA, escrowTokenAccount } =
        deriveCampaignPDAs(program.programId, twitterId, invalidCampaignId);

      await expect(
        program.methods
          .createCampaignWithEscrow(
            invalidCampaignId,
            configHash,
            new anchor.BN(startDate),
            new anchor.BN(endDate),
            totalBudget
          )
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: brandWallet.publicKey,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: escrowTokenAccount,
            usdcMint: usdcMint,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/InvalidTimeframe/);
    });

    it("should fail when start date is in the past", async () => {
      // Campaign with past start date
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime - 3600; // 1 hour in the past
      const endDate = currentTime + 86400; // 1 day in the future
      const totalBudget = new anchor.BN(100000000); // 100 USDC

      // Create a unique campaign ID for this test
      const pastCampaignId = campaignId + "_past";

      // Get PDAs for this specific campaign
      const { campaignPDA, campaignEscrowPDA, escrowTokenAccount } =
        deriveCampaignPDAs(program.programId, twitterId, pastCampaignId);

      await expect(
        program.methods
          .createCampaignWithEscrow(
            pastCampaignId,
            configHash,
            new anchor.BN(startDate),
            new anchor.BN(endDate),
            totalBudget
          )
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: brandWallet.publicKey,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: escrowTokenAccount,
            usdcMint: usdcMint,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/InvalidTimeframe/);
    });
  });

  describe("Campaign Status Management", () => {
    let campaignId2: string;
    let campaignPDA2: PublicKey;
    let campaignEscrowPDA2: PublicKey;
    let escrowTokenAccount2: PublicKey;

    beforeEach(async () => {
      // Create a new campaign for status tests
      campaignId2 = "campaign_status_" + Date.now().toString();

      // Use the helper function to derive all PDAs consistently
      const pdas = deriveCampaignPDAs(
        program.programId,
        twitterId,
        campaignId2
      );

      campaignPDA2 = pdas.campaignPDA;
      campaignEscrowPDA2 = pdas.campaignEscrowPDA;
      escrowTokenAccount2 = pdas.escrowTokenAccount;

      // Create the campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600; // 1 hour in the future
      const endDate = currentTime + 86400; // 1 day in the future
      const totalBudget = new anchor.BN(50000000); // 50 USDC

      try {
        await program.methods
          .createCampaignWithEscrow(
            campaignId2,
            configHash,
            new anchor.BN(startDate),
            new anchor.BN(endDate),
            totalBudget
          )
          .accountsPartial({
            campaign: campaignPDA2,
            campaignEscrow: campaignEscrowPDA2,
            twitterAccount: twitterAccountPDA,
            brandWallet: brandWallet.publicKey,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: escrowTokenAccount2,
            usdcMint: usdcMint,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc();
      } catch (error) {
        console.error("Failed to create campaign in beforeEach:", error);
        throw error;
      }
    }, 15000);

    it("should successfully pause a campaign", async () => {
      await program.methods
        .updateCampaignStatus({ paused: {} })
        .accountsPartial({
          campaign: campaignPDA2,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
        })
        .signers([brandWallet])
        .rpc();

      // Verify campaign was paused
      const campaign = await program.account.campaign.fetch(campaignPDA2);
      expect(campaign.status).toEqual({ paused: {} });
    });

    it("should successfully complete a campaign", async () => {
      await program.methods
        .updateCampaignStatus({ completed: {} })
        .accountsPartial({
          campaign: campaignPDA2,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
        })
        .signers([brandWallet])
        .rpc();

      // Verify campaign was completed
      const campaign = await program.account.campaign.fetch(campaignPDA2);
      expect(campaign.status).toEqual({ completed: {} });
    });

    it("should successfully cancel a campaign", async () => {
      // Create another campaign to cancel
      const cancelCampaignId = "campaign_cancel_" + Date.now().toString();

      // Use helper function to get PDAs
      const cancelPDAs = deriveCampaignPDAs(
        program.programId,
        twitterId,
        cancelCampaignId
      );

      // Create the campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(20000000); // 20 USDC

      try {
        await program.methods
          .createCampaignWithEscrow(
            cancelCampaignId,
            configHash,
            new anchor.BN(startDate),
            new anchor.BN(endDate),
            totalBudget
          )
          .accountsPartial({
            campaign: cancelPDAs.campaignPDA,
            campaignEscrow: cancelPDAs.campaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: brandWallet.publicKey,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: cancelPDAs.escrowTokenAccount,
            usdcMint: usdcMint,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc();

        await program.methods
          .updateCampaignStatus({ cancelled: {} })
          .accountsPartial({
            campaign: cancelPDAs.campaignPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: brandWallet.publicKey,
          })
          .signers([brandWallet])
          .rpc();

        // Verify campaign was cancelled
        const campaign = await program.account.campaign.fetch(
          cancelPDAs.campaignPDA
        );
        expect(campaign.status).toEqual({ cancelled: {} });
      } catch (error) {
        console.error("Error in cancel campaign test:", error);
        throw error;
      }
    });

    it("should fail to update a completed campaign", async () => {
      // First complete the campaign
      await program.methods
        .updateCampaignStatus({ completed: {} })
        .accountsPartial({
          campaign: campaignPDA2,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
        })
        .signers([brandWallet])
        .rpc();

      // Then try to update it again (should fail)
      await expect(
        program.methods
          .updateCampaignStatus({ active: {} })
          .accountsPartial({
            campaign: campaignPDA2,
            twitterAccount: twitterAccountPDA,
            brandWallet: brandWallet.publicKey,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/CampaignAlreadyCompleted/);
    });
  });

  describe("Campaign Verification", () => {
    let verificationCampaignId: string;
    let verificationCampaignPDA: PublicKey;

    beforeEach(async () => {
      // Create a campaign for verification tests
      verificationCampaignId = "campaign_verify_" + Date.now().toString();

      // Use the helper function to derive consistent PDAs
      const { campaignPDA, campaignEscrowPDA, escrowTokenAccount } =
        deriveCampaignPDAs(
          program.programId,
          twitterId,
          verificationCampaignId
        );

      verificationCampaignPDA = campaignPDA;

      // Create the campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(20000000); // 20 USDC

      await program.methods
        .createCampaignWithEscrow(
          verificationCampaignId,
          configHash,
          new anchor.BN(startDate),
          new anchor.BN(endDate),
          totalBudget
        )
        .accountsPartial({
          campaign: campaignPDA,
          campaignEscrow: campaignEscrowPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
          brandTokenAccount: brandTokenAccount,
          escrowTokenAccount: escrowTokenAccount,
          usdcMint: usdcMint,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([brandWallet])
        .rpc();
    }, 15000);

    it("should successfully verify a campaign config hash", async () => {
      await program.methods
        .verifyCampaign(configHash)
        .accountsPartial({
          campaign: verificationCampaignPDA,
          twitterAccount: twitterAccountPDA,
          verifier: brandWallet.publicKey,
        })
        .signers([brandWallet])
        .rpc();
    });

    it("should fail to verify a campaign with incorrect hash", async () => {
      const incorrectHash = "incorrecthash" + Date.now().toString();

      await expect(
        program.methods
          .verifyCampaign(incorrectHash)
          .accountsPartial({
            campaign: verificationCampaignPDA,
            twitterAccount: twitterAccountPDA,
            verifier: brandWallet.publicKey,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/CampaignHashMismatch/);
    });
  });

  describe("Creator Management", () => {
    let creatorCampaignId: string;
    let creatorCampaignPDA: PublicKey;
    let creatorCampaignEscrowPDA: PublicKey;
    let creatorEscrowTokenAccount: PublicKey;

    beforeEach(async () => {
      // Create a campaign for creator tests
      creatorCampaignId = "campaign_creator_" + Date.now().toString();

      // IMPORTANT: Use consistent seed naming - matches what's in the program
      [creatorCampaignPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("campaign"),
          Buffer.from(twitterId),
          Buffer.from(creatorCampaignId),
        ],
        program.programId
      );

      [creatorCampaignEscrowPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("campaign-escrow"), // FIX: Use hyphen, not underscore
          Buffer.from(twitterId),
          Buffer.from(creatorCampaignId),
        ],
        program.programId
      );

      [creatorEscrowTokenAccount] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("escrow-token-account"),
          Buffer.from(twitterId),
          Buffer.from(creatorCampaignId),
        ],
        program.programId
      );

      // Create the campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(200000000); // 200 USDC

      await program.methods
        .createCampaignWithEscrow(
          creatorCampaignId,
          configHash,
          new anchor.BN(startDate),
          new anchor.BN(endDate),
          totalBudget
        )
        .accountsPartial({
          campaign: creatorCampaignPDA,
          campaignEscrow: creatorCampaignEscrowPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
          brandTokenAccount: brandTokenAccount,
          escrowTokenAccount: creatorEscrowTokenAccount,
          usdcMint: usdcMint,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([brandWallet])
        .rpc();
    }, 15000);

    it("should successfully add a creator to a campaign", async () => {
      // Creator payment parameters
      const basePayment = new anchor.BN(10000000); // 10 USDC
      const maxBonus = new anchor.BN(5000000); // 5 USDC

      // Calculate creator payment PDA
      const creator1Id = "creator1_" + Date.now().toString();
      const [creator1PaymentPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("creator-payment"),
          Buffer.from(twitterId),
          Buffer.from(creatorCampaignId),
          Buffer.from(creator1Id),
        ],
        program.programId
      );

      await program.methods
        .addCreatorToCampaign(creator1Id, basePayment, maxBonus)
        .accountsPartial({
          campaign: creatorCampaignPDA,
          campaignEscrow: creatorCampaignEscrowPDA,
          creatorPayment: creator1PaymentPDA,
          twitterAccount: twitterAccountPDA,
          creatorWallet: creator1.publicKey,
          brandWallet: brandWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Verify creator was added
      const creatorPayment = await program.account.creatorPayment.fetch(
        creator1PaymentPDA
      );
      expect(creatorPayment.campaign.toString()).toBe(
        creatorCampaignPDA.toString()
      );
      expect(creatorPayment.campaignId).toBe(creatorCampaignId);
      expect(creatorPayment.creatorId).toBe(creator1Id);
      expect(creatorPayment.creatorWallet.toString()).toBe(
        creator1.publicKey.toString()
      );
      expect(creatorPayment.basePaymentAmount.toNumber()).toBe(
        basePayment.toNumber()
      );
      expect(creatorPayment.maxBonusAmount.toNumber()).toBe(
        maxBonus.toNumber()
      );
      expect(creatorPayment.basePaymentPaid).toBe(false);
      expect(creatorPayment.bonusPaidAmount.toNumber()).toBe(0);
      expect(creatorPayment.paymentStatus).toEqual({ pending: {} });
    });

    it("should fail when adding a creator with base payment exceeding escrow funds", async () => {
      // Create a different campaign with low funds
      const lowFundsCampaignId = "campaign_lowfunds_" + Date.now().toString();

      const [lowFundsCampaignPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("campaign"),
          Buffer.from(twitterId),
          Buffer.from(lowFundsCampaignId),
        ],
        program.programId
      );

      const [lowFundsEscrowPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("campaign-escrow"), // FIX: Use hyphen, not underscore
          Buffer.from(twitterId),
          Buffer.from(lowFundsCampaignId),
        ],
        program.programId
      );

      const [lowFundsTokenAccount] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("escrow-token-account"),
          Buffer.from(twitterId),
          Buffer.from(lowFundsCampaignId),
        ],
        program.programId
      );

      // Create campaign with only 5 USDC
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(5000000); // 5 USDC

      await program.methods
        .createCampaignWithEscrow(
          lowFundsCampaignId,
          configHash,
          new anchor.BN(startDate),
          new anchor.BN(endDate),
          totalBudget
        )
        .accountsPartial({
          campaign: lowFundsCampaignPDA,
          campaignEscrow: lowFundsEscrowPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
          brandTokenAccount: brandTokenAccount,
          escrowTokenAccount: lowFundsTokenAccount,
          usdcMint: usdcMint,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([brandWallet])
        .rpc();

      // Try to add creator with large base payment
      const creator2Id = "creator2_lowfunds_" + Date.now().toString();
      const [creator2PaymentPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("creator-payment"),
          Buffer.from(twitterId),
          Buffer.from(lowFundsCampaignId),
          Buffer.from(creator2Id),
        ],
        program.programId
      );

      const largeBasePayment = new anchor.BN(10000000); // 10 USDC (more than escrow)
      const maxBonus = new anchor.BN(5000000); // 5 USDC

      await expect(
        program.methods
          .addCreatorToCampaign(creator2Id, largeBasePayment, maxBonus)
          .accountsPartial({
            campaign: lowFundsCampaignPDA,
            campaignEscrow: lowFundsEscrowPDA,
            creatorPayment: creator2PaymentPDA,
            twitterAccount: twitterAccountPDA,
            creatorWallet: creator2.publicKey,
            brandWallet: brandWallet.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/InsufficientFunds/);
    });
  });

  describe("Payment Processing", () => {
    let paymentCampaignId: string;
    let paymentCampaignPDA: PublicKey;
    let paymentCampaignEscrowPDA: PublicKey;
    let paymentEscrowTokenAccount: PublicKey;
    let creator1PaymentPDA: PublicKey;
    let creator2PaymentPDA: PublicKey;
    let creator1Id: string;
    let creator2Id: string;

    beforeEach(async () => {
      // Create a campaign for payment tests
      paymentCampaignId = "campaign_payment_" + Date.now().toString();

      // Derive PDAs using the correct seeds
      // Note: Using the helper function would be better but showing the direct way for clarity
      [paymentCampaignPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("campaign"),
          Buffer.from(twitterId),
          Buffer.from(paymentCampaignId),
        ],
        program.programId
      );

      // Important! This is the fix - use "campaign-escrow" with a dash, not underscore
      [paymentCampaignEscrowPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("campaign-escrow"),
          Buffer.from(twitterId),
          Buffer.from(paymentCampaignId),
        ],
        program.programId
      );

      [paymentEscrowTokenAccount] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("escrow-token-account"),
          Buffer.from(twitterId),
          Buffer.from(paymentCampaignId),
        ],
        program.programId
      );

      // Create the campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(200000000); // 200 USDC

      try {
        await program.methods
          .createCampaignWithEscrow(
            paymentCampaignId,
            configHash,
            new anchor.BN(startDate),
            new anchor.BN(endDate),
            totalBudget
          )
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: brandWallet.publicKey,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: paymentEscrowTokenAccount,
            usdcMint: usdcMint,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc();
      } catch (error) {
        console.error("Failed to create campaign for payment tests:", error);
        throw error;
      }

      // Add two creators to the campaign
      creator1Id = "creator1_payment_" + Date.now().toString();
      creator2Id = "creator2_payment_" + Date.now().toString();

      [creator1PaymentPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("creator-payment"),
          Buffer.from(twitterId),
          Buffer.from(paymentCampaignId),
          Buffer.from(creator1Id),
        ],
        program.programId
      );

      [creator2PaymentPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("creator-payment"),
          Buffer.from(twitterId),
          Buffer.from(paymentCampaignId),
          Buffer.from(creator2Id),
        ],
        program.programId
      );

      try {
        // Add creator 1
        const basePayment1 = new anchor.BN(10000000); // 10 USDC
        const maxBonus1 = new anchor.BN(5000000); // 5 USDC

        await program.methods
          .addCreatorToCampaign(creator1Id, basePayment1, maxBonus1)
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator1PaymentPDA,
            twitterAccount: twitterAccountPDA,
            creatorWallet: creator1.publicKey,
            brandWallet: brandWallet.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Add creator 2
        const basePayment2 = new anchor.BN(15000000); // 15 USDC
        const maxBonus2 = new anchor.BN(7500000); // 7.5 USDC

        await program.methods
          .addCreatorToCampaign(creator2Id, basePayment2, maxBonus2)
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator2PaymentPDA,
            twitterAccount: twitterAccountPDA,
            creatorWallet: creator2.publicKey,
            brandWallet: brandWallet.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();
      } catch (error) {
        console.error("Failed to add creators to campaign:", error);
        throw error;
      }
    }, 30000);

    it("should successfully process base payment to a creator", async () => {
      try {
        await program.methods
          .payBasePayment()
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator1PaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: paymentEscrowTokenAccount,
            creatorTokenAccount: creator1TokenAccount,
            creatorWallet: creator1.publicKey,
            authority: brandWallet.publicKey,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Verify base payment was processed
        const creatorPayment = await program.account.creatorPayment.fetch(
          creator1PaymentPDA
        );
        expect(creatorPayment.basePaymentPaid).toBe(true);
        expect(creatorPayment.paymentStatus).toEqual({ basePaid: {} });

        // Check remaining funds in escrow
        const campaignEscrow = await program.account.campaignEscrow.fetch(
          paymentCampaignEscrowPDA
        );
        expect(campaignEscrow.remainingFunds.toNumber()).toBe(190000000); // 200 - 10 = 190 USDC
      } catch (error) {
        console.error("Base payment test failed:", error);
        throw error;
      }
    });

    it("should successfully process bonus payment to a creator", async () => {
      try {
        // First pay base payment
        await program.methods
          .payBasePayment()
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator1PaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: paymentEscrowTokenAccount,
            creatorTokenAccount: creator1TokenAccount,
            creatorWallet: creator1.publicKey,
            authority: brandWallet.publicKey,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Then pay bonus
        const bonusAmount = new anchor.BN(2500000); // 2.5 USDC

        await program.methods
          .payBonus(bonusAmount)
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator1PaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: paymentEscrowTokenAccount,
            creatorTokenAccount: creator1TokenAccount,
            creatorWallet: creator1.publicKey,
            authority: brandWallet.publicKey,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Verify bonus payment was processed
        const creatorPayment = await program.account.creatorPayment.fetch(
          creator1PaymentPDA
        );
        expect(creatorPayment.bonusPaidAmount.toNumber()).toBe(
          bonusAmount.toNumber()
        );
        expect(creatorPayment.paymentStatus).toEqual({ bonusPaid: {} });

        // Check remaining funds in escrow
        const campaignEscrow = await program.account.campaignEscrow.fetch(
          paymentCampaignEscrowPDA
        );
        expect(campaignEscrow.remainingFunds.toNumber()).toBe(187500000); // 200 - 10 - 2.5 = 187.5 USDC
      } catch (error) {
        console.error("Bonus payment test failed:", error);
        throw error;
      }
    });

    it("should fail when trying to pay bonus before base payment", async () => {
      const bonusAmount = new anchor.BN(2500000); // 2.5 USDC

      await expect(
        program.methods
          .payBonus(bonusAmount)
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator2PaymentPDA, // Creator 2 hasn't received base payment
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: paymentEscrowTokenAccount,
            creatorTokenAccount: creator2TokenAccount,
            creatorWallet: creator2.publicKey,
            authority: brandWallet.publicKey,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/BasePaymentNotProcessed/);
    });

    it("should fail when trying to pay bonus exceeding max amount", async () => {
      try {
        // First pay base payment
        await program.methods
          .payBasePayment()
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator2PaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: paymentEscrowTokenAccount,
            creatorTokenAccount: creator2TokenAccount,
            creatorWallet: creator2.publicKey,
            authority: brandWallet.publicKey,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();
      } catch (error) {
        console.error("Base payment in max bonus test failed:", error);
        throw error;
      }

      // Try to pay excessive bonus
      const excessiveBonus = new anchor.BN(10000000); // 10 USDC (more than max bonus of 7.5)

      await expect(
        program.methods
          .payBonus(excessiveBonus)
          .accountsPartial({
            campaign: paymentCampaignPDA,
            campaignEscrow: paymentCampaignEscrowPDA,
            creatorPayment: creator2PaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: paymentEscrowTokenAccount,
            creatorTokenAccount: creator2TokenAccount,
            creatorWallet: creator2.publicKey,
            authority: brandWallet.publicKey,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/BonusExceedsMaximum/);
    });
  });

  describe("Fund Reclamation", () => {
    let reclaimCampaignId: string;
    let reclaimCampaignPDA: PublicKey;
    let reclaimCampaignEscrowPDA: PublicKey;
    let reclaimEscrowTokenAccount: PublicKey;

    beforeEach(async () => {
      // Create a campaign for reclaim tests
      reclaimCampaignId = "campaign_reclaim_" + Date.now().toString();

      // Use the helper function to derive PDAs
      const pdas = deriveCampaignPDAs(
        program.programId,
        twitterId,
        reclaimCampaignId
      );

      reclaimCampaignPDA = pdas.campaignPDA;
      reclaimCampaignEscrowPDA = pdas.campaignEscrowPDA;
      reclaimEscrowTokenAccount = pdas.escrowTokenAccount;

      // Create the campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(100000000); // 100 USDC

      await program.methods
        .createCampaignWithEscrow(
          reclaimCampaignId,
          configHash,
          new anchor.BN(startDate),
          new anchor.BN(endDate),
          totalBudget
        )
        .accountsPartial({
          campaign: reclaimCampaignPDA,
          campaignEscrow: reclaimCampaignEscrowPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
          brandTokenAccount: brandTokenAccount,
          escrowTokenAccount: reclaimEscrowTokenAccount,
          usdcMint: usdcMint,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([brandWallet])
        .rpc();

      // Mark campaign as completed
      await program.methods
        .updateCampaignStatus({ completed: {} })
        .accountsPartial({
          campaign: reclaimCampaignPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
        })
        .signers([brandWallet])
        .rpc();
    }, 20000);

    it("should successfully reclaim remaining funds", async () => {
      // Record brand's token balance before reclaim (for comparison later)
      const balanceBefore = await provider.connection.getTokenAccountBalance(
        brandTokenAccount
      );
      const brandBalanceBefore = parseInt(balanceBefore.value.amount);

      await program.methods
        .reclaimRemainingFunds()
        .accountsPartial({
          campaign: reclaimCampaignPDA,
          campaignEscrow: reclaimCampaignEscrowPDA,
          twitterAccount: twitterAccountPDA,
          escrowTokenAccount: reclaimEscrowTokenAccount,
          brandTokenAccount: brandTokenAccount,
          brandWallet: brandWallet.publicKey,
          usdcMint: usdcMint,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Verify funds were reclaimed
      const campaignEscrow = await program.account.campaignEscrow.fetch(
        reclaimCampaignEscrowPDA
      );
      expect(campaignEscrow.remainingFunds.toNumber()).toBe(0);

      // Check brand token balance
      const balanceAfter = await provider.connection.getTokenAccountBalance(
        brandTokenAccount
      );
      const brandBalanceAfter = parseInt(balanceAfter.value.amount);
      expect(brandBalanceAfter).toBe(brandBalanceBefore + 100000000); // +100 USDC
    });

    it("should fail to reclaim funds from active campaign", async () => {
      // Create another campaign that will stay active
      const activeCampaignId = "campaign_active_" + Date.now().toString();

      // Use helper function to derive PDAs for active campaign
      const activePdas = deriveCampaignPDAs(
        program.programId,
        twitterId,
        activeCampaignId
      );

      const activeCampaignPDA = activePdas.campaignPDA;
      const activeCampaignEscrowPDA = activePdas.campaignEscrowPDA;
      const activeEscrowTokenAccount = activePdas.escrowTokenAccount;

      // Create the active campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(50000000); // 50 USDC

      await program.methods
        .createCampaignWithEscrow(
          activeCampaignId,
          configHash,
          new anchor.BN(startDate),
          new anchor.BN(endDate),
          totalBudget
        )
        .accountsPartial({
          campaign: activeCampaignPDA,
          campaignEscrow: activeCampaignEscrowPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
          brandTokenAccount: brandTokenAccount,
          escrowTokenAccount: activeEscrowTokenAccount,
          usdcMint: usdcMint,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([brandWallet])
        .rpc();

      // Try to reclaim funds from active campaign
      await expect(
        program.methods
          .reclaimRemainingFunds()
          .accountsPartial({
            campaign: activeCampaignPDA,
            campaignEscrow: activeCampaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: activeEscrowTokenAccount,
            brandTokenAccount: brandTokenAccount,
            brandWallet: brandWallet.publicKey,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc()
      ).rejects.toThrow(/CampaignNotActive/);
    });
  });

  describe("Dispute Management", () => {
    let disputeCampaignId: string;
    let disputeCampaignPDA: PublicKey;
    let disputeCampaignEscrowPDA: PublicKey;
    let disputeEscrowTokenAccount: PublicKey;
    let creatorPaymentPDA: PublicKey;
    let disputePDA: PublicKey;

    beforeEach(async () => {
      // Create a campaign for dispute tests
      disputeCampaignId = "campaign_dispute_" + Date.now().toString();

      // Use helper function to derive PDAs
      const pdas = deriveCampaignPDAs(
        program.programId,
        twitterId,
        disputeCampaignId
      );

      disputeCampaignPDA = pdas.campaignPDA;
      disputeCampaignEscrowPDA = pdas.campaignEscrowPDA;
      disputeEscrowTokenAccount = pdas.escrowTokenAccount;

      // Create the campaign
      const currentTime = Math.floor(Date.now() / 1000);
      const startDate = currentTime + 3600;
      const endDate = currentTime + 86400;
      const totalBudget = new anchor.BN(100000000); // 100 USDC

      await program.methods
        .createCampaignWithEscrow(
          disputeCampaignId,
          configHash,
          new anchor.BN(startDate),
          new anchor.BN(endDate),
          totalBudget
        )
        .accountsPartial({
          campaign: disputeCampaignPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
          brandTokenAccount: brandTokenAccount,
          escrowTokenAccount: disputeEscrowTokenAccount,
          usdcMint: usdcMint,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([brandWallet])
        .rpc();

      // Add creator
      const creatorId = "creator_dispute_" + Date.now().toString();

      [creatorPaymentPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("creator-payment"),
          Buffer.from(twitterId),
          Buffer.from(disputeCampaignId),
          Buffer.from(creatorId),
        ],
        program.programId
      );

      const basePayment = new anchor.BN(20000000); // 20 USDC
      const maxBonus = new anchor.BN(10000000); // 10 USDC

      await program.methods
        .addCreatorToCampaign(creatorId, basePayment, maxBonus)
        .accountsPartial({
          campaign: disputeCampaignPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          creatorPayment: creatorPaymentPDA,
          twitterAccount: twitterAccountPDA,
          creatorWallet: creator1.publicKey,
          brandWallet: brandWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Process base payment
      await program.methods
        .payBasePayment()
        .accountsPartial({
          campaign: disputeCampaignPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          creatorPayment: creatorPaymentPDA,
          twitterAccount: twitterAccountPDA,
          escrowTokenAccount: disputeEscrowTokenAccount,
          creatorTokenAccount: creator1TokenAccount,
          creatorWallet: creator1.publicKey,
          authority: brandWallet.publicKey,
          usdcMint: usdcMint,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Setup dispute PDA
      const disputeId = "dispute_" + Date.now().toString();

      [disputePDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("dispute"),
          Buffer.from(twitterId),
          Buffer.from(disputeCampaignId),
          Buffer.from(creatorId),
          Buffer.from(disputeId),
        ],
        program.programId
      );
    }, 30000);

    it("should successfully file and resolve a dispute", async () => {
      // File a dispute from brand
      const disputeId = "brand_dispute_" + Date.now().toString();
      const evidenceHash = Array.from({ length: 32 }, () =>
        Math.floor(Math.random() * 256)
      );

      const creatorId = "creator_dispute_" + Date.now().toString();
      [disputePDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("dispute"),
          Buffer.from(twitterId),
          Buffer.from(disputeCampaignId),
          Buffer.from(creatorId),
          Buffer.from(disputeId),
        ],
        program.programId
      );

      // Setup new creator payment for this dispute
      const [disputeCreatorPaymentPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("creator-payment"),
          Buffer.from(twitterId),
          Buffer.from(disputeCampaignId),
          Buffer.from(creatorId),
        ],
        program.programId
      );

      // Add creator for the dispute
      const basePayment = new anchor.BN(20000000); // 20 USDC
      const maxBonus = new anchor.BN(10000000); // 10 USDC

      await program.methods
        .addCreatorToCampaign(creatorId, basePayment, maxBonus)
        .accountsPartial({
          campaign: disputeCampaignPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          creatorPayment: disputeCreatorPaymentPDA,
          twitterAccount: twitterAccountPDA,
          creatorWallet: creator1.publicKey,
          brandWallet: brandWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Process base payment for this creator
      await program.methods
        .payBasePayment()
        .accountsPartial({
          campaign: disputeCampaignPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          creatorPayment: disputeCreatorPaymentPDA,
          twitterAccount: twitterAccountPDA,
          escrowTokenAccount: disputeEscrowTokenAccount,
          creatorTokenAccount: creator1TokenAccount,
          creatorWallet: creator1.publicKey,
          authority: brandWallet.publicKey,
          usdcMint: usdcMint,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // File the dispute
      await program.methods
        .fileBrandDispute(disputeId, evidenceHash)
        .accountsPartial({
          dispute: disputePDA,
          campaign: disputeCampaignPDA,
          creatorPayment: disputeCreatorPaymentPDA,
          twitterAccount: twitterAccountPDA,
          brandWallet: brandWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Verify dispute was filed
      const dispute = await program.account.dispute.fetch(disputePDA);
      expect(dispute.campaignId).toBe(disputeCampaignId);
      expect(dispute.disputeId).toBe(disputeId);
      expect(dispute.brandWallet.toString()).toBe(
        brandWallet.publicKey.toString()
      );
      expect(dispute.creatorWallet.toString()).toBe(
        creator1.publicKey.toString()
      );
      expect(dispute.initiatedBy).toEqual({ brand: {} });
      expect(dispute.status).toEqual({ filed: {} });

      // Have creator respond
      const responseHash = Array.from({ length: 32 }, () =>
        Math.floor(Math.random() * 256)
      );

      await program.methods
        .respondToDispute(responseHash)
        .accountsPartial({
          dispute: disputePDA,
          twitterAccount: twitterAccountPDA,
          responder: creator1.publicKey,
        })
        .signers([creator1])
        .rpc();

      // Verify response was added
      const updatedDispute = await program.account.dispute.fetch(disputePDA);
      expect(updatedDispute.status).toEqual({ underReview: {} });

      // Find recipient token account based on resolution
      const recipientTokenAccount = creator1TokenAccount; // Resolving in creator's favor for this test

      // Resolve the dispute
      const refundAmount = new anchor.BN(5000000); // 5 USDC refund

      await program.methods
        .resolveDispute({ resolvedCreatorFavor: {} }, refundAmount)
        .accountsPartial({
          dispute: disputePDA,
          campaign: disputeCampaignPDA,
          creatorPayment: disputeCreatorPaymentPDA,
          twitterAccount: twitterAccountPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          escrowTokenAccount: disputeEscrowTokenAccount,
          recipientTokenAccount: recipientTokenAccount,
          usdcMint: usdcMint,
          authority: disputeAuthority.publicKey,
          brandWallet: brandWallet.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([disputeAuthority])
        .rpc();

      // Verify dispute was resolved
      const resolvedDispute = await program.account.dispute.fetch(disputePDA);
      expect(resolvedDispute.status).toEqual({ resolvedCreatorFavor: {} });
      expect(resolvedDispute.resolutionTimestamp).not.toBeNull();
    });

    it("should allow a creator to file a dispute", async () => {
      // Add another creator to test creator-initiated disputes
      const creator2Id = "creator2_dispute_" + Date.now().toString();

      const [creator2PaymentPDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("creator-payment"),
          Buffer.from(twitterId),
          Buffer.from(disputeCampaignId),
          Buffer.from(creator2Id),
        ],
        program.programId
      );

      const basePayment = new anchor.BN(10000000); // 10 USDC
      const maxBonus = new anchor.BN(5000000); // 5 USDC

      await program.methods
        .addCreatorToCampaign(creator2Id, basePayment, maxBonus)
        .accountsPartial({
          campaign: disputeCampaignPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          creatorPayment: creator2PaymentPDA,
          twitterAccount: twitterAccountPDA,
          creatorWallet: creator2.publicKey,
          brandWallet: brandWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Process base payment to creator2
      await program.methods
        .payBasePayment()
        .accountsPartial({
          campaign: disputeCampaignPDA,
          campaignEscrow: disputeCampaignEscrowPDA,
          creatorPayment: creator2PaymentPDA,
          twitterAccount: twitterAccountPDA,
          escrowTokenAccount: disputeEscrowTokenAccount,
          creatorTokenAccount: creator2TokenAccount,
          creatorWallet: creator2.publicKey,
          authority: brandWallet.publicKey,
          usdcMint: usdcMint,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // File a dispute from creator
      const disputeId = "creator_dispute_" + Date.now().toString();
      const evidenceHash = Array.from({ length: 32 }, () =>
        Math.floor(Math.random() * 256)
      );

      const [creatorDisputePDA] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("dispute"),
          Buffer.from(twitterId),
          Buffer.from(disputeCampaignId),
          Buffer.from(creator2Id),
          Buffer.from(disputeId),
        ],
        program.programId
      );

      await program.methods
        .fileCreatorDispute(disputeId, evidenceHash)
        .accountsPartial({
          dispute: creatorDisputePDA,
          campaign: disputeCampaignPDA,
          creatorPayment: creator2PaymentPDA,
          twitterAccount: twitterAccountPDA,
          creatorWallet: creator2.publicKey,
          brandWallet: brandWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([creator2])
        .rpc();

      // Verify creator dispute was filed
      const dispute = await program.account.dispute.fetch(creatorDisputePDA);
      expect(dispute.disputeId).toBe(disputeId);
      expect(dispute.initiatedBy).toEqual({ creator: {} });
      expect(dispute.status).toEqual({ filed: {} });
    });
  });
});
