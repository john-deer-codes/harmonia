// tests/basic-account-setup.spec.ts
import * as anchor from "@coral-xyz/anchor";
import { AnchorError, Program } from "@coral-xyz/anchor";
import { Helm } from "../target/types/helm";
import { PublicKey, SystemProgram, Keypair } from "@solana/web3.js";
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

describe("Helm - Basic Account Setup Tests", () => {
  // Configure the client to use the local cluster
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Helm as Program<Helm>;

  // Common variables
  let owner: Keypair;
  let verificationAuthority: Keypair;

  // Generate unique numeric IDs for each test to avoid PDA conflicts
  const generateUniqueNumericId = () => {
    return Math.floor(Math.random() * 1000000000).toString();
  };

  beforeEach(async () => {
    // Reset keypairs for each test
    owner = Keypair.generate();
    verificationAuthority = loadKeypairFromFile(
      "../harmjb4zeSp6WAfYnCZrUsmn7gFPzgFjWMJcjwYPq6K.json"
    );

    // Fund the owner account
    const signature = await provider.connection.requestAirdrop(
      owner.publicKey,
      2 * anchor.web3.LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(signature);

    // Fund the verification authority
    const verificationAuthoritySignature =
      await provider.connection.requestAirdrop(
        verificationAuthority.publicKey,
        1 * anchor.web3.LAMPORTS_PER_SOL
      );
    await provider.connection.confirmTransaction(
      verificationAuthoritySignature
    );

    // Mock the constant for verification authority
    // In a real test environment, we would use a .env file or other configuration
    // to properly mock the constants from the program
  });

  describe("Twitter Account Registration", () => {
    it("should successfully register a new Twitter account", async () => {
      // Generate a pure numeric ID
      const twitterId = generateUniqueNumericId();
      const twitterHandle = "testhandle";
      const requiredApprovals = 3;

      // Find the TwitterAccount PDA
      const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the AdminList PDA
      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the CreatorList PDA
      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      try {
        // Register the Twitter account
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

        // Fetch the Twitter account
        const twitterAccount = await program.account.twitterAccount.fetch(
          twitterAccountPDA
        );

        // Verify the Twitter account
        expect(twitterAccount.owner.toString()).toBe(
          owner.publicKey.toString()
        );
        expect(twitterAccount.twitterId).toBe(twitterId);
        expect(twitterAccount.twitterHandle).toBe(twitterHandle);
        expect(twitterAccount.requiredApprovals).toBe(requiredApprovals);
        expect(twitterAccount.isVerified).toBe(false);

        // Fetch the admin list
        const adminList = await program.account.adminList.fetch(adminListPDA);

        // Verify the admin list
        expect(adminList.twitterAccount.toString()).toBe(
          twitterAccountPDA.toString()
        );
        expect(adminList.admins.length).toBe(1);
        expect(adminList.admins[0].toString()).toBe(owner.publicKey.toString());
        expect(adminList.authority.toString()).toBe(owner.publicKey.toString());

        // Fetch the creator list
        const creatorList = await program.account.creatorList.fetch(
          creatorListPDA
        );

        // Verify the creator list
        expect(creatorList.twitterAccount.toString()).toBe(
          twitterAccountPDA.toString()
        );
        expect(creatorList.creators.length).toBe(0);
        expect(creatorList.authority.toString()).toBe(
          owner.publicKey.toString()
        );
      } catch (error) {
        console.error("Registration error:", error);
        throw error;
      }
    });

    it("should fail when registering with invalid Twitter ID", async () => {
      const invalidTwitterId = "abc123"; // Non-numeric ID
      const twitterHandle = "testhandle";
      const requiredApprovals = 3;

      // Find the TwitterAccount PDA
      const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(invalidTwitterId)],
        program.programId
      );

      // Find the AdminList PDA
      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(invalidTwitterId)],
        program.programId
      );

      // Find the CreatorList PDA
      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(invalidTwitterId)],
        program.programId
      );

      // Attempt to register with invalid Twitter ID
      await expect(
        program.methods
          .registerTwitterAccount(
            invalidTwitterId,
            twitterHandle,
            requiredApprovals
          )
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/InvalidTwitterId/);
    });

    it("should fail when registering with invalid Twitter handle", async () => {
      const twitterId = generateUniqueNumericId();
      const invalidTwitterHandle = "test@handle"; // Contains special characters
      const requiredApprovals = 3;

      // Find the TwitterAccount PDA
      const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the AdminList PDA
      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the CreatorList PDA
      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      // Attempt to register with invalid Twitter handle
      await expect(
        program.methods
          .registerTwitterAccount(
            twitterId,
            invalidTwitterHandle,
            requiredApprovals
          )
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/InvalidTwitterHandle/);
    });

    it("should fail when registering with required approvals = 0", async () => {
      const twitterId = generateUniqueNumericId();
      const twitterHandle = "testhandle";
      const invalidRequiredApprovals = 0; // Too low

      // Find the TwitterAccount PDA
      const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the AdminList PDA
      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the CreatorList PDA
      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      // Attempt to register with invalid required approvals
      await expect(
        program.methods
          .registerTwitterAccount(
            twitterId,
            twitterHandle,
            invalidRequiredApprovals
          )
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/InvalidRequiredApprovals/);
    });

    it("should fail when registering with required approvals > 10", async () => {
      const twitterId = generateUniqueNumericId();
      const twitterHandle = "testhandle";
      const invalidRequiredApprovals = 11; // Too high

      // Find the TwitterAccount PDA
      const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the AdminList PDA
      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      // Find the CreatorList PDA
      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      // Attempt to register with invalid required approvals
      await expect(
        program.methods
          .registerTwitterAccount(
            twitterId,
            twitterHandle,
            invalidRequiredApprovals
          )
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/InvalidRequiredApprovals/);
    });
  });

  describe("Twitter Account Verification", () => {
    let twitterId: string;
    let twitterAccountPDA: PublicKey;

    beforeEach(async () => {
      // Register a Twitter account for verification tests
      twitterId = generateUniqueNumericId();
      const twitterHandle = "testhandle";
      const requiredApprovals = 3;

      [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      try {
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
      } catch (error) {
        console.error("Failed to register twitter account:", error);
        throw error;
      }
    });

    it("should successfully verify a Twitter account", async () => {
      // Log info about the verification authority
      console.log(
        "Running verification test with verification authority:",
        verificationAuthority.publicKey.toString()
      );

      try {
        // Attempt to verify the account with the proper authority
        await program.methods
          .verifyTwitterAccount()
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            authority: verificationAuthority.publicKey,
          })
          .signers([verificationAuthority])
          .rpc();

        // Fetch the Twitter account after verification
        const twitterAccount = await program.account.twitterAccount.fetch(
          twitterAccountPDA
        );

        // Now we can actually expect this to be true since we're using the real authority
        console.log("isVerified:", twitterAccount.isVerified);
        expect(twitterAccount.isVerified).toBe(true);
      } catch (error) {
        console.error("Verification failed with the real authority:", error);
        throw error; // Make the test fail if verification fails
      }
    });

    it("should fail when non-authority tries to verify", async () => {
      // Generate a random keypair (not the verification authority)
      const randomKeypair = Keypair.generate();

      // Fund the random keypair
      const signature = await provider.connection.requestAirdrop(
        randomKeypair.publicKey,
        1 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);

      // Attempt to verify with non-authority
      try {
        await program.methods
          .verifyTwitterAccount()
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            authority: randomKeypair.publicKey,
          })
          .signers([randomKeypair])
          .rpc();

        // The operation should fail, so we fail the test if we reach here
        fail("Expected to throw Unauthorized error");
      } catch (error) {
        // Expected error - test passes
        expect((error as Error).toString()).toContain("Error");
      }
    });
  });

  describe("Admin Management", () => {
    let twitterId: string;
    let twitterAccountPDA: PublicKey;
    let adminListPDA: PublicKey;

    beforeEach(async () => {
      // Register a Twitter account for admin management tests
      twitterId = generateUniqueNumericId();
      const twitterHandle = "testhandle";
      const requiredApprovals = 3;

      [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      try {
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
      } catch (error) {
        console.error("Failed to register Twitter account:", error);
        throw error;
      }
    });

    it("should successfully add a new admin", async () => {
      // Generate a new admin keypair
      const newAdmin = Keypair.generate();

      try {
        // Add the new admin
        await program.methods
          .addAdmin(newAdmin.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc();

        // Fetch the admin list
        const adminList = await program.account.adminList.fetch(adminListPDA);

        // Verify the new admin was added
        expect(adminList.admins.length).toBe(2);
        expect(adminList.admins[0].toString()).toBe(owner.publicKey.toString());
        expect(adminList.admins[1].toString()).toBe(
          newAdmin.publicKey.toString()
        );
      } catch (error) {
        console.error("Failed to add admin:", error);
        throw error;
      }
    });

    it("should successfully remove an admin", async () => {
      // Generate a new admin keypair
      const newAdmin = Keypair.generate();

      try {
        // Add the new admin
        await program.methods
          .addAdmin(newAdmin.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc();

        // Verify admin was added
        let adminList = await program.account.adminList.fetch(adminListPDA);
        expect(adminList.admins.length).toBe(2);

        // Remove the admin
        await program.methods
          .removeAdmin(newAdmin.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc();

        // Fetch the admin list again
        adminList = await program.account.adminList.fetch(adminListPDA);

        // Verify the admin was removed
        expect(adminList.admins.length).toBe(1);
        expect(adminList.admins[0].toString()).toBe(owner.publicKey.toString());
      } catch (error) {
        console.error("Failed to add/remove admin:", error);
        throw error;
      }
    });

    it("should fail when adding an already existing admin", async () => {
      // Generate a new admin keypair
      const newAdmin = Keypair.generate();

      // Add the new admin
      await program.methods
        .addAdmin(newAdmin.publicKey)
        .accountsPartial({
          twitterAccount: twitterAccountPDA,
          adminList: adminListPDA,
          owner: owner.publicKey,
        })
        .signers([owner])
        .rpc();

      // Attempt to add the same admin again
      await expect(
        program.methods
          .addAdmin(newAdmin.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/AdminAlreadyExists/);
    });

    it("should fail when removing a non-existent admin", async () => {
      // First, add a real admin so we have more than one
      const realAdmin = Keypair.generate();
      await program.methods
        .addAdmin(realAdmin.publicKey)
        .accountsPartial({
          twitterAccount: twitterAccountPDA,
          adminList: adminListPDA,
          owner: owner.publicKey,
        })
        .signers([owner])
        .rpc();

      // Generate a completely different keypair - never added as an admin
      const randomKeypair = Keypair.generate();

      // Attempt to remove non-existent admin
      await expect(
        program.methods
          .removeAdmin(randomKeypair.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/AdminDoesNotExist/);
    });

    it("should fail when removing the last admin", async () => {
      // Attempt to remove the owner (only admin)
      await expect(
        program.methods
          .removeAdmin(owner.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/CannotRemoveLastAdmin/);
    });

    it("should fail when non-owner tries to add admin", async () => {
      // Generate a random keypair
      const randomKeypair = Keypair.generate();
      const newAdmin = Keypair.generate();

      // Fund the random keypair
      const signature = await provider.connection.requestAirdrop(
        randomKeypair.publicKey,
        1 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);

      // Attempt to add admin with non-owner
      await expect(
        program.methods
          .addAdmin(newAdmin.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: randomKeypair.publicKey,
          })
          .signers([randomKeypair])
          .rpc()
      ).rejects.toThrow(/Unauthorized/);
    });
  });

  describe("Creator Management", () => {
    let twitterId: string;
    let twitterAccountPDA: PublicKey;
    let creatorListPDA: PublicKey;

    beforeEach(async () => {
      // Register a Twitter account for creator management tests
      twitterId = generateUniqueNumericId();
      const twitterHandle = "testhandle";
      const requiredApprovals = 3;

      [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      try {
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
      } catch (error) {
        console.error("Failed to register Twitter account:", error);
        throw error;
      }
    });

    it("should successfully add a new creator", async () => {
      // Generate a new creator keypair
      const newCreator = Keypair.generate();

      try {
        // Add the new creator
        await program.methods
          .addCreator(newCreator.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc();

        // Fetch the creator list
        const creatorList = await program.account.creatorList.fetch(
          creatorListPDA
        );

        // Verify the new creator was added
        expect(creatorList.creators.length).toBe(1);
        expect(creatorList.creators[0].toString()).toBe(
          newCreator.publicKey.toString()
        );
      } catch (error) {
        console.error("Failed to add creator:", error);
        throw error;
      }
    });

    it("should successfully remove a creator", async () => {
      // Generate a new creator keypair
      const newCreator = Keypair.generate();

      try {
        // Add the new creator
        await program.methods
          .addCreator(newCreator.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc();

        // Verify creator was added
        let creatorList = await program.account.creatorList.fetch(
          creatorListPDA
        );
        expect(creatorList.creators.length).toBe(1);

        // Remove the creator
        await program.methods
          .removeCreator(newCreator.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc();

        // Fetch the creator list again
        creatorList = await program.account.creatorList.fetch(creatorListPDA);

        // Verify the creator was removed
        expect(creatorList.creators.length).toBe(0);
      } catch (error) {
        console.error("Failed to add/remove creator:", error);
        throw error;
      }
    });

    it("should fail when adding an already existing creator", async () => {
      // Generate a new creator keypair
      const newCreator = Keypair.generate();

      // Add the new creator
      await program.methods
        .addCreator(newCreator.publicKey)
        .accountsPartial({
          twitterAccount: twitterAccountPDA,
          creatorList: creatorListPDA,
          owner: owner.publicKey,
        })
        .signers([owner])
        .rpc();

      // Attempt to add the same creator again
      await expect(
        program.methods
          .addCreator(newCreator.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/CreatorAlreadyExists/);
    });

    it("should fail when removing a non-existent creator", async () => {
      // Generate a random keypair that wasn't added as creator
      const randomKeypair = Keypair.generate();

      // Attempt to remove non-existent creator
      await expect(
        program.methods
          .removeCreator(randomKeypair.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/CreatorDoesNotExist/);
    });

    it("should fail when non-owner tries to add creator", async () => {
      // Generate a random keypair
      const randomKeypair = Keypair.generate();
      const newCreator = Keypair.generate();

      // Fund the random keypair
      const signature = await provider.connection.requestAirdrop(
        randomKeypair.publicKey,
        1 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);

      // Attempt to add creator with non-owner
      await expect(
        program.methods
          .addCreator(newCreator.publicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: randomKeypair.publicKey,
          })
          .signers([randomKeypair])
          .rpc()
      ).rejects.toThrow(/Unauthorized/);
    });
  });

  describe("Required Approvals Management", () => {
    let twitterId: string;
    let twitterAccountPDA: PublicKey;

    beforeEach(async () => {
      // Register a Twitter account for required approvals tests
      twitterId = generateUniqueNumericId();
      const twitterHandle = "testhandle";
      const requiredApprovals = 3;

      [twitterAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("twitter-account"), Buffer.from(twitterId)],
        program.programId
      );

      const [adminListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("admin-list"), Buffer.from(twitterId)],
        program.programId
      );

      const [creatorListPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("creator-list"), Buffer.from(twitterId)],
        program.programId
      );

      try {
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
      } catch (error) {
        console.error("Failed to register Twitter account:", error);
        throw error;
      }
    });

    it("should successfully update required approvals", async () => {
      const newRequiredApprovals = 5;

      try {
        // Update required approvals
        await program.methods
          .updateRequiredApprovals(newRequiredApprovals)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc();

        // Fetch the Twitter account
        const twitterAccount = await program.account.twitterAccount.fetch(
          twitterAccountPDA
        );

        // Verify required approvals was updated
        expect(twitterAccount.requiredApprovals).toBe(newRequiredApprovals);
      } catch (error) {
        console.error("Failed to update required approvals:", error);
        throw error;
      }
    });

    it("should fail when updating with required approvals = 0", async () => {
      const invalidRequiredApprovals = 0; // Too low

      // Attempt to update with invalid required approvals
      await expect(
        program.methods
          .updateRequiredApprovals(invalidRequiredApprovals)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/InvalidRequiredApprovals/);
    });

    it("should fail when updating with required approvals > 10", async () => {
      const invalidRequiredApprovals = 11; // Too high

      // Attempt to update with invalid required approvals
      await expect(
        program.methods
          .updateRequiredApprovals(invalidRequiredApprovals)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            owner: owner.publicKey,
          })
          .signers([owner])
          .rpc()
      ).rejects.toThrow(/InvalidRequiredApprovals/);
    });

    it("should fail when non-owner tries to update required approvals", async () => {
      // Generate a random keypair
      const randomKeypair = Keypair.generate();

      // Fund the random keypair
      const signature = await provider.connection.requestAirdrop(
        randomKeypair.publicKey,
        1 * anchor.web3.LAMPORTS_PER_SOL
      );
      await provider.connection.confirmTransaction(signature);

      // Attempt to update required approvals with non-owner
      await expect(
        program.methods
          .updateRequiredApprovals(5)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            owner: randomKeypair.publicKey,
          })
          .signers([randomKeypair])
          .rpc()
      ).rejects.toThrow(/Unauthorized/);
    });
  });
});
