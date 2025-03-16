// File: tests/harmonia-campaign-platform.ts
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import {
  PublicKey,
  Keypair,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createMint,
  createAccount,
  mintTo,
} from "@solana/spl-token";
import { describe, it, expect, jest } from "@jest/globals";
import { Helm } from "../target/types/helm";

describe("harmonia_campaign_platform", () => {
  // Configure the client to use the local cluster
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Helm as Program<Helm>;

  // Test wallets and accounts
  const brandWallet = anchor.web3.Keypair.generate();
  const creatorWallet = anchor.web3.Keypair.generate();
  const platformAuthority = anchor.web3.Keypair.generate();
  const mintAuthority = Keypair.generate();

  // Campaign data
  const campaignId = "campaign123";
  const creatorId = "creator456";
  const configHash =
    "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890";

  // Payment amounts
  const totalBudget = new anchor.BN(1000000); // 1 USDC (assuming 6 decimals)
  const basePayment = new anchor.BN(500000); // 0.5 USDC
  const maxBonus = new anchor.BN(300000); // 0.3 USDC
  const bonusAmount = new anchor.BN(100000); // 0.1 USDC

  // Token accounts
  let usdcMint: PublicKey;
  let brandTokenAccount: PublicKey;
  let creatorTokenAccount: PublicKey;

  // PDAs
  let campaignPDA: PublicKey;
  let campaignEscrowPDA: PublicKey;
  let escrowTokenAccountPDA: PublicKey;
  let creatorPaymentPDA: PublicKey;

  // Find PDAs and setup accounts
  beforeAll(async () => {
    // Wait for airdrop confirmation before proceeding
    const brandAirdropTx = await provider.connection.requestAirdrop(
      brandWallet.publicKey,
      10 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(brandAirdropTx);

    const creatorAirdropTx = await provider.connection.requestAirdrop(
      creatorWallet.publicKey,
      10 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(creatorAirdropTx);

    const platformAirdropTx = await provider.connection.requestAirdrop(
      platformAuthority.publicKey,
      10 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(platformAirdropTx);

    const mintAuthorityAirdropTx = await provider.connection.requestAirdrop(
      mintAuthority.publicKey,
      1 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(mintAuthorityAirdropTx);

    // Create USDC mint (for test purposes)
    usdcMint = await createMint(
      provider.connection,
      brandWallet,
      mintAuthority.publicKey,
      null,
      6 // 6 decimals like USDC
    );

    // Create token accounts
    brandTokenAccount = await createAccount(
      provider.connection,
      brandWallet,
      usdcMint,
      brandWallet.publicKey
    );

    creatorTokenAccount = await createAccount(
      provider.connection,
      creatorWallet,
      usdcMint,
      creatorWallet.publicKey
    );

    // Mint tokens to brand wallet
    await mintTo(
      provider.connection,
      brandWallet,
      usdcMint,
      brandTokenAccount,
      mintAuthority,
      2000000 // 2 USDC
    );

    // Find PDAs
    [campaignPDA] = await anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("campaign"), Buffer.from(campaignId)],
      program.programId
    );

    [campaignEscrowPDA] = await anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("campaign_escrow"), Buffer.from(campaignId)],
      program.programId
    );

    [escrowTokenAccountPDA] =
      await anchor.web3.PublicKey.findProgramAddressSync(
        [Buffer.from("escrow_token_account"), Buffer.from(campaignId)],
        program.programId
      );

    [creatorPaymentPDA] = await anchor.web3.PublicKey.findProgramAddressSync(
      [
        Buffer.from("creator_payment"),
        Buffer.from(campaignId),
        Buffer.from(creatorId),
      ],
      program.programId
    );
  }, 600000);

  it("Creates a campaign", async () => {
    try {
      await program.methods
        .createBrandCampaign(campaignId, configHash)
        .accountsPartial({
          brandWallet: brandWallet.publicKey,
          campaign: campaignPDA,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Fetch and validate campaign data
      const campaignAccount = await program.account.campaign.fetch(campaignPDA);
      expect(campaignAccount.campaignId).toBe(campaignId);
      expect(campaignAccount.brandWallet.toString()).toBe(
        brandWallet.publicKey.toString()
      );
      expect(campaignAccount.status).toBe(1); // 1 = ACTIVE
      expect(campaignAccount.configHash).toBe(configHash);
    } catch (error) {
      console.error("Error in creating campaign:", error);
      throw error;
    }
  });

  it("Initializes campaign escrow", async () => {
    try {
      await program.methods
        .initializeCampaignEscrow(campaignId, totalBudget)
        .accountsPartial({
          brandWallet: brandWallet.publicKey,
          campaign: campaignPDA,
          campaignEscrow: campaignEscrowPDA,
          brandTokenAccount: brandTokenAccount,
          escrowTokenAccount: escrowTokenAccountPDA,
          usdcMint: usdcMint,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: anchor.web3.SYSVAR_RENT_PUBKEY,
        })
        .signers([brandWallet])
        .rpc();

      // Fetch and validate escrow data
      const escrowAccount =
        await program.account.campaignEscrow.fetch(campaignEscrowPDA);
      expect(escrowAccount.campaignId).toBe(campaignId);
      expect(escrowAccount.totalFunds.toString()).toBe(totalBudget.toString());
      expect(escrowAccount.remainingFunds.toString()).toBe(
        totalBudget.toString()
      );
      expect(escrowAccount.brandWallet.toString()).toBe(
        brandWallet.publicKey.toString()
      );
    } catch (error) {
      console.error("Error in initializing campaign escrow:", error);
      throw error;
    }
  });

  it("Adds a creator to campaign", async () => {
    try {
      await program.methods
        .addCreatorToBrandCampaign(campaignId, creatorId, basePayment, maxBonus)
        .accountsPartial({
          brandWallet: brandWallet.publicKey,
          creatorWallet: creatorWallet.publicKey,
          campaign: campaignPDA,
          campaignEscrow: campaignEscrowPDA,
          creatorPayment: creatorPaymentPDA,
          systemProgram: SystemProgram.programId,
        })
        .signers([brandWallet])
        .rpc();

      // Fetch and validate creator payment data
      const creatorPaymentAccount =
        await program.account.creatorPayment.fetch(creatorPaymentPDA);
      expect(creatorPaymentAccount.campaignId).toBe(campaignId);
      expect(creatorPaymentAccount.creatorId).toBe(creatorId);
      expect(creatorPaymentAccount.basePaymentAmount.toString()).toBe(
        basePayment.toString()
      );
      expect(creatorPaymentAccount.maxBonusAmount.toString()).toBe(
        maxBonus.toString()
      );
      expect(creatorPaymentAccount.basePaymentPaid).toBe(false);
      expect(creatorPaymentAccount.paymentStatus).toBe(0); // 0 = PENDING
    } catch (error) {
      console.error("Error in adding creator to campaign:", error);
      throw error;
    }
  });

  it("Pays base payment to creator", async () => {
    try {
      // Get initial token balances
      const initialEscrowBalance =
        await provider.connection.getTokenAccountBalance(escrowTokenAccountPDA);
      const initialCreatorBalance =
        await provider.connection.getTokenAccountBalance(creatorTokenAccount);

      await program.methods
        .payBasePayment(campaignId, creatorId)
        .accountsPartial({
          platformAuthority: platformAuthority.publicKey,
          campaign: campaignPDA,
          campaignEscrow: campaignEscrowPDA,
          creatorPayment: creatorPaymentPDA,
          escrowTokenAccount: escrowTokenAccountPDA,
          creatorTokenAccount: creatorTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([platformAuthority])
        .rpc();

      // Fetch and validate updated data
      const updatedCreatorPayment =
        await program.account.creatorPayment.fetch(creatorPaymentPDA);
      expect(updatedCreatorPayment.basePaymentPaid).toBe(true);
      expect(updatedCreatorPayment.paymentStatus).toBe(1); // 1 = BASE_PAID

      const updatedEscrow =
        await program.account.campaignEscrow.fetch(campaignEscrowPDA);
      expect(updatedEscrow.remainingFunds.toString()).toBe(
        totalBudget.sub(basePayment).toString()
      );

      // Check token balances
      const finalEscrowBalance =
        await provider.connection.getTokenAccountBalance(escrowTokenAccountPDA);
      const finalCreatorBalance =
        await provider.connection.getTokenAccountBalance(creatorTokenAccount);

      const escrowDiff =
        parseInt(initialEscrowBalance.value.amount) -
        parseInt(finalEscrowBalance.value.amount);
      const creatorDiff =
        parseInt(finalCreatorBalance.value.amount) -
        parseInt(initialCreatorBalance.value.amount);

      expect(escrowDiff.toString()).toBe(basePayment.toString());
      expect(creatorDiff.toString()).toBe(basePayment.toString());
    } catch (error) {
      console.error("Error in paying base payment to creator:", error);
      throw error;
    }
  });

  it("Pays bonus to creator", async () => {
    try {
      // Get initial token balances
      const initialEscrowBalance =
        await provider.connection.getTokenAccountBalance(escrowTokenAccountPDA);
      const initialCreatorBalance =
        await provider.connection.getTokenAccountBalance(creatorTokenAccount);

      await program.methods
        .payBonus(campaignId, creatorId, bonusAmount)
        .accountsPartial({
          platformAuthority: platformAuthority.publicKey,
          campaign: campaignPDA,
          campaignEscrow: campaignEscrowPDA,
          creatorPayment: creatorPaymentPDA,
          escrowTokenAccount: escrowTokenAccountPDA,
          creatorTokenAccount: creatorTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([platformAuthority])
        .rpc();

      // Fetch and validate updated data
      const updatedCreatorPayment =
        await program.account.creatorPayment.fetch(creatorPaymentPDA);
      expect(updatedCreatorPayment.bonusPaidAmount.toString()).toBe(
        bonusAmount.toString()
      );
      expect(updatedCreatorPayment.paymentStatus).toBe(2); // 2 = BONUS_PAID

      const updatedEscrow =
        await program.account.campaignEscrow.fetch(campaignEscrowPDA);
      expect(updatedEscrow.remainingFunds.toString()).toBe(
        totalBudget.sub(basePayment).sub(bonusAmount).toString()
      );

      // Check token balances
      const finalEscrowBalance =
        await provider.connection.getTokenAccountBalance(escrowTokenAccountPDA);
      const finalCreatorBalance =
        await provider.connection.getTokenAccountBalance(creatorTokenAccount);

      const escrowDiff =
        parseInt(initialEscrowBalance.value.amount) -
        parseInt(finalEscrowBalance.value.amount);
      const creatorDiff =
        parseInt(finalCreatorBalance.value.amount) -
        parseInt(initialCreatorBalance.value.amount);

      expect(escrowDiff.toString()).toBe(bonusAmount.toString());
      expect(creatorDiff.toString()).toBe(bonusAmount.toString());
    } catch (error) {
      console.error("Error in paying bonus to creator:", error);
      throw error;
    }
  });

  it("Updates campaign status", async () => {
    try {
      const newStatus = 3; // 3 = COMPLETED

      await program.methods
        .updateBrandCampaignStatus(newStatus)
        .accountsPartial({
          campaign: campaignPDA,
          brandWallet: brandWallet.publicKey,
        })
        .signers([brandWallet])
        .rpc();

      // Fetch and validate updated status
      const updatedCampaign = await program.account.campaign.fetch(campaignPDA);
      expect(updatedCampaign.status).toBe(newStatus);
    } catch (error) {
      console.error("Error in updating campaign status:", error);
      throw error;
    }
  });

  it("Reclaims remaining funds", async () => {
    try {
      // Get initial token balances
      const initialEscrowBalance =
        await provider.connection.getTokenAccountBalance(escrowTokenAccountPDA);
      const initialBrandBalance =
        await provider.connection.getTokenAccountBalance(brandTokenAccount);

      await program.methods
        .reclaimRemainingFunds(campaignId)
        .accountsPartial({
          brandWallet: brandWallet.publicKey,
          campaign: campaignPDA,
          campaignEscrow: campaignEscrowPDA,
          escrowTokenAccount: escrowTokenAccountPDA,
          brandTokenAccount: brandTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([brandWallet])
        .rpc();

      // Fetch and validate updated data
      const updatedEscrow =
        await program.account.campaignEscrow.fetch(campaignEscrowPDA);
      expect(updatedEscrow.remainingFunds.toString()).toBe("0");

      // Check token balances
      const finalEscrowBalance =
        await provider.connection.getTokenAccountBalance(escrowTokenAccountPDA);
      const finalBrandBalance =
        await provider.connection.getTokenAccountBalance(brandTokenAccount);

      const escrowDiff = parseInt(initialEscrowBalance.value.amount);
      const brandDiff =
        parseInt(finalBrandBalance.value.amount) -
        parseInt(initialBrandBalance.value.amount);

      expect(finalEscrowBalance.value.amount).toBe("0");
      expect(brandDiff.toString()).toBe(escrowDiff.toString());
    } catch (error) {
      console.error("Error in reclaiming remaining funds:", error);
      throw error;
    }
  });

  it("Verifies campaign configuration", async () => {
    try {
      await program.methods
        .verifyBrandCampaign(configHash)
        .accountsPartial({
          campaign: campaignPDA,
        })
        .rpc();

      // Test pass
    } catch (error) {
      console.error("Error in verifying campaign:", error);
      throw error;
    }

    // Test failure case
    const wrongHash =
      "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef";

    await expect(async () => {
      await program.methods
        .verifyBrandCampaign(wrongHash)
        .accountsPartial({
          campaign: campaignPDA,
        })
        .rpc();
    }).rejects.toThrow();
  });

  describe("Error conditions", () => {
    it("Fails to add creator when campaign isn't active", async () => {
      try {
        // Create a new campaign for this test
        const newCampaignId = "inactiveCampaign";
        const newCreatorId = "creatorForInactive";

        const [newCampaignPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [Buffer.from("campaign"), Buffer.from(newCampaignId)],
            program.programId
          );

        const [newCreatorPaymentPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [
              Buffer.from("creator_payment"),
              Buffer.from(newCampaignId),
              Buffer.from(newCreatorId),
            ],
            program.programId
          );

        // Create the campaign
        await program.methods
          .createBrandCampaign(newCampaignId, configHash)
          .accountsPartial({
            brandWallet: brandWallet.publicKey,
            campaign: newCampaignPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Set to COMPLETED (3)
        await program.methods
          .updateBrandCampaignStatus(3)
          .accountsPartial({
            campaign: newCampaignPDA,
            brandWallet: brandWallet.publicKey,
          })
          .signers([brandWallet])
          .rpc();

        // This should fail because the campaign isn't active
        await expect(async () => {
          await program.methods
            .addCreatorToBrandCampaign(
              newCampaignId,
              newCreatorId,
              basePayment,
              maxBonus
            )
            .accountsPartial({
              brandWallet: brandWallet.publicKey,
              creatorWallet: creatorWallet.publicKey,
              campaign: newCampaignPDA,
              campaignEscrow: campaignEscrowPDA,
              creatorPayment: newCreatorPaymentPDA,
              systemProgram: SystemProgram.programId,
            })
            .signers([brandWallet])
            .rpc();
        }).rejects.toThrow();
      } catch (error) {
        console.error("Error in testing inactive campaign:", error);
        throw error;
      }
    });

    it("Fails to pay base payment twice", async () => {
      try {
        // Create a new campaign and setup for this test
        const newCampaignId = "duplicatePaymentCampaign";
        const newCreatorId = "duplicatePaymentCreator";

        // Find PDAs
        const [newCampaignPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [Buffer.from("campaign"), Buffer.from(newCampaignId)],
            program.programId
          );

        const [newEscrowPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [Buffer.from("campaign_escrow"), Buffer.from(newCampaignId)],
            program.programId
          );

        const [newEscrowTokenPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [Buffer.from("escrow_token_account"), Buffer.from(newCampaignId)],
            program.programId
          );

        const [newCreatorPaymentPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [
              Buffer.from("creator_payment"),
              Buffer.from(newCampaignId),
              Buffer.from(newCreatorId),
            ],
            program.programId
          );

        // Create the campaign
        await program.methods
          .createBrandCampaign(newCampaignId, configHash)
          .accountsPartial({
            brandWallet: brandWallet.publicKey,
            campaign: newCampaignPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Setup escrow
        await program.methods
          .initializeCampaignEscrow(newCampaignId, totalBudget)
          .accountsPartial({
            brandWallet: brandWallet.publicKey,
            campaign: newCampaignPDA,
            campaignEscrow: newEscrowPDA,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: newEscrowTokenPDA,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc();

        // Add creator
        await program.methods
          .addCreatorToBrandCampaign(
            newCampaignId,
            newCreatorId,
            basePayment,
            maxBonus
          )
          .accountsPartial({
            brandWallet: brandWallet.publicKey,
            creatorWallet: creatorWallet.publicKey,
            campaign: newCampaignPDA,
            campaignEscrow: newEscrowPDA,
            creatorPayment: newCreatorPaymentPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Make first payment (should succeed)
        await program.methods
          .payBasePayment(newCampaignId, newCreatorId)
          .accountsPartial({
            platformAuthority: platformAuthority.publicKey,
            campaign: newCampaignPDA,
            campaignEscrow: newEscrowPDA,
            creatorPayment: newCreatorPaymentPDA,
            escrowTokenAccount: newEscrowTokenPDA,
            creatorTokenAccount: creatorTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([platformAuthority])
          .rpc();

        // Try to make second payment (should fail)
        await expect(async () => {
          await program.methods
            .payBasePayment(newCampaignId, newCreatorId)
            .accountsPartial({
              platformAuthority: platformAuthority.publicKey,
              campaign: newCampaignPDA,
              campaignEscrow: newEscrowPDA,
              creatorPayment: newCreatorPaymentPDA,
              escrowTokenAccount: newEscrowTokenPDA,
              creatorTokenAccount: creatorTokenAccount,
              tokenProgram: TOKEN_PROGRAM_ID,
            })
            .signers([platformAuthority])
            .rpc();
        }).rejects.toThrow();
      } catch (error) {
        console.error("Error in testing duplicate payment:", error);
        throw error;
      }
    });

    it("Fails to pay bonus before base payment", async () => {
      try {
        // Create a new campaign and setup for this test
        const newCampaignId = "bonusBeforeBase";
        const newCreatorId = "bonusBeforeBaseCreator";

        await mintTo(
          provider.connection,
          brandWallet,
          usdcMint,
          brandTokenAccount,
          mintAuthority,
          2000000 // 2 USDC - to ensure there's enough for all tests
        );

        // Find PDAs
        const [newCampaignPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [Buffer.from("campaign"), Buffer.from(newCampaignId)],
            program.programId
          );

        const [newEscrowPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [Buffer.from("campaign_escrow"), Buffer.from(newCampaignId)],
            program.programId
          );

        const [newEscrowTokenPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [Buffer.from("escrow_token_account"), Buffer.from(newCampaignId)],
            program.programId
          );

        const [newCreatorPaymentPDA] =
          await anchor.web3.PublicKey.findProgramAddressSync(
            [
              Buffer.from("creator_payment"),
              Buffer.from(newCampaignId),
              Buffer.from(newCreatorId),
            ],
            program.programId
          );

        // Create the campaign
        await program.methods
          .createBrandCampaign(newCampaignId, configHash)
          .accountsPartial({
            brandWallet: brandWallet.publicKey,
            campaign: newCampaignPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Setup escrow
        const largeBudget = new anchor.BN(1500000); // 1.5 USDC
        await program.methods
          .initializeCampaignEscrow(newCampaignId, largeBudget)
          .accountsPartial({
            brandWallet: brandWallet.publicKey,
            campaign: newCampaignPDA,
            campaignEscrow: newEscrowPDA,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: newEscrowTokenPDA,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
            rent: anchor.web3.SYSVAR_RENT_PUBKEY,
          })
          .signers([brandWallet])
          .rpc();

        // Add creator
        await program.methods
          .addCreatorToBrandCampaign(
            newCampaignId,
            newCreatorId,
            basePayment,
            maxBonus
          )
          .accountsPartial({
            brandWallet: brandWallet.publicKey,
            creatorWallet: creatorWallet.publicKey,
            campaign: newCampaignPDA,
            campaignEscrow: newEscrowPDA,
            creatorPayment: newCreatorPaymentPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([brandWallet])
          .rpc();

        // Try to pay bonus before base payment
        await expect(async () => {
          await program.methods
            .payBonus(newCampaignId, newCreatorId, bonusAmount)
            .accountsPartial({
              platformAuthority: platformAuthority.publicKey,
              campaign: newCampaignPDA,
              campaignEscrow: newEscrowPDA,
              creatorPayment: newCreatorPaymentPDA,
              escrowTokenAccount: newEscrowTokenPDA,
              creatorTokenAccount: creatorTokenAccount,
              tokenProgram: TOKEN_PROGRAM_ID,
            })
            .signers([platformAuthority])
            .rpc();
        }).rejects.toThrow();
      } catch (error) {
        console.error("Error in testing bonus before base:", error);
        throw error;
      }
    });
  });
});

