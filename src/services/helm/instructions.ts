// File: src//services/helm/instructions.ts

import { BN, Program } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import {
  findTwitterAccountPDA,
  findAdminListPDA,
  findCreatorListPDA,
  findContentPDA,
  createContentHash,
  findPlatformConfigPDA,
  findFeeVaultPDA,
  findContentSlotPDA,
  findSlotAuctionPDA,
  findBidPDA,
  findContentDeliveryPDA,
  findRevisionCounterPDA,
  findRevisionRequestPDA,
  findCampaignPDA,
  findCampaignEscrowPDA,
  findEscrowTokenAccountPDA,
  findCreatorPaymentPDA,
} from "./accounts";
import { ContentType } from "./types";
import { Helm } from "./program";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";

export class HelmInstructions {
  constructor(private program: Program<Helm>) {}

  /**
   * Twitter Management
   */

  /**
   * Register a new Twitter account
   */
  registerTwitterAccount(
    twitterId: string,
    twitterHandle: string,
    owner: PublicKey
  ) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    const [creatorListPda] = findCreatorListPDA(twitterId);

    return this.program.methods
      .registerTwitterAccount(twitterId, twitterHandle)
      .accountsPartial({
        twitterAccount: twitterAccountPda,
        adminList: adminListPda,
        creatorList: creatorListPda,
        owner,
        systemProgram: SystemProgram.programId,
      });
  }

  /**
   * Verify a Twitter account
   */
  verifyTwitterAccount(twitterId: string, owner: PublicKey) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);

    return this.program.methods.verifyTwitterAccount().accountsPartial({
      twitterAccount: twitterAccountPda,
      owner,
    });
  }

  /**
   * Admin Instructions
   */

  /**
   * Add an admin to a Twitter account
   */
  addAdmin(twitterId: string, newAdmin: PublicKey, owner: PublicKey) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);

    return this.program.methods.addAdmin(newAdmin).accountsPartial({
      adminList: adminListPda,
      twitterAccount: twitterAccountPda,
      owner,
    });
  }

  /**
   * Remove an admin from a Twitter account
   */
  removeAdmin(twitterId: string, adminToRemove: PublicKey, owner: PublicKey) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    return this.program?.methods.removeAdmin(adminToRemove).accountsPartial({
      adminList: adminListPda,
      twitterAccount: twitterAccountPda,
      owner,
    });
  }

  /**
   * Creator Instructions
   */

  /**
   * Add a creator to a Twitter account
   */
  addCreator(twitterId: string, creator: PublicKey) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    const [creatorListPda] = findCreatorListPDA(twitterId);

    return this.program.methods.addCreator(creator).accountsPartial({
      creatorList: creatorListPda,
      twitterAccount: twitterAccountPda,
      owner: adminListPda,
    });
  }

  /**
   * Remove a creator from a Twitter account
   */
  removeCreator(twitterId: string, creator: PublicKey) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    const [creatorListPda] = findCreatorListPDA(twitterId);

    return this.program.methods.removeCreator(creator).accountsPartial({
      creatorList: creatorListPda,
      twitterAccount: twitterAccountPda,
      owner: adminListPda,
    });
  }

  /**
   * Content Instructions
   */

  /**
   * Submit content for approval
   */
  submitForApproval(
    twitterId: string,
    content: string,
    contentType: ContentType,
    author: PublicKey,
    scheduledFor?: number
  ) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    const contentHash = createContentHash(content);
    const [contentPda] = findContentPDA(twitterAccountPda, author, contentHash);

    return this.program.methods
      .submitForApproval(
        contentType,
        Array.from(contentHash),
        scheduledFor ? new BN(scheduledFor) : null
      )
      .accountsPartial({
        content: contentPda,
        twitterAccount: twitterAccountPda,
        adminList: adminListPda,
        authority: author,
        systemProgram: SystemProgram.programId,
      });
  }

  /**
   * Approve content
   */
  approveContent(
    twitterId: string,
    content: string,
    author: PublicKey,
    authority: PublicKey
  ) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    const contentHash = createContentHash(content);
    const [contentPda] = findContentPDA(twitterAccountPda, author, contentHash);

    return this.program.methods.approveContent().accountsPartial({
      content: contentPda,
      twitterAccount: twitterAccountPda,
      adminList: adminListPda,
      authority,
    });
  }

  /**
   * Reject content
   */
  rejectContent(
    twitterId: string,
    content: string,
    author: PublicKey,
    authority: PublicKey,
    reason: string
  ) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    const contentHash = createContentHash(content);
    const [contentPda] = findContentPDA(twitterAccountPda, author, contentHash);

    return this.program.methods.rejectContent(reason).accountsPartial({
      content: contentPda,
      twitterAccount: twitterAccountPda,
      adminList: adminListPda,
      authority,
    });
  }

  /**
   * Cancel content
   */
  cancelContent(
    twitterId: string,
    content: string,
    author: PublicKey,
    authority: PublicKey
  ) {
    const [twitterAccountPda] = findTwitterAccountPDA(twitterId);
    const [adminListPda] = findAdminListPDA(twitterId);
    const contentHash = createContentHash(content);
    const [contentPda] = findContentPDA(twitterAccountPda, author, contentHash);

    return this.program.methods.cancelContent().accountsPartial({
      content: contentPda,
      twitterAccount: twitterAccountPda,
      adminList: adminListPda,
      authority,
    });
  }

  /**
   * Creator Slot Auction Platform
   */

  /**
   * Initialize the platform configuration for creator slot auctions
   */
  initializeCreatorSlotAuctionPlatform(
    feeBasisPoints: number,
    authorizedFeeRecipients: PublicKey[],
    authority: PublicKey,
    feeVaultTokenAccount: PublicKey,
    usdcMint: PublicKey
  ) {
    const [platformConfigPda] = findPlatformConfigPDA();
    const [feeVaultPda] = findFeeVaultPDA(platformConfigPda);

    return this.program.methods
      .initializeCreatorSlotAuctionPlatform(
        feeBasisPoints,
        authorizedFeeRecipients
      )
      .accountsPartial({
        authority,
        platformConfig: platformConfigPda,
        feeVault: feeVaultPda,
        feeVaultTokenAccount,
        usdcMint,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: SystemProgram.programId,
      });
  }

  /**
   * Manage fee recipients (add or remove)
   */
  manageFeeRecipients(
    action: { add: {} } | { remove: {} },
    authority: PublicKey,
    recipient: PublicKey
  ) {
    const [platformConfigPda] = findPlatformConfigPDA();

    return this.program.methods.manageFeeRecipients(action).accountsPartial({
      authority,
      platformConfig: platformConfigPda,
      recipient,
    });
  }

  /**
   * Withdraw fees to an authorized recipient
   */
  withdrawFees(
    amount: BN,
    authority: PublicKey,
    recipient: PublicKey,
    recipientTokenAccount: PublicKey,
    usdcMint: PublicKey
  ) {
    const [platformConfigPda] = findPlatformConfigPDA();
    const [feeVaultPda] = findFeeVaultPDA(platformConfigPda);

    return this.program.methods.withdrawFees(amount).accountsPartial({
      authority,
      platformConfig: platformConfigPda,
      feeVault: feeVaultPda,
      feeVaultTokenAccount: recipientTokenAccount,
      recipientTokenAccount,
      recipient,
      usdcMint,
      tokenProgram: TOKEN_PROGRAM_ID,
    });
  }

  /**
   * Create a content slot for future auction
   */
  createSlot(
    slotDate: BN,
    slotTime: string,
    expectedEngagement: number,
    maxRevisions: number,
    creator: PublicKey
  ) {
    const [slotPda] = findContentSlotPDA(creator, slotDate);

    return this.program.methods
      .createSlot(slotDate, slotTime, expectedEngagement, maxRevisions)
      .accountsPartial({
        creator,
        slot: slotPda,
        systemProgram: SystemProgram.programId,
      });
  }

  /**
   * Create an auction for a content slot
   */
  createAuction(
    title: string,
    description: string,
    category: string,
    basePrice: BN,
    startsAt: BN,
    durationSeconds: BN,
    nftRequired: boolean,
    nftCollection: PublicKey | null,
    creator: PublicKey,
    slot: PublicKey,
    escrow: PublicKey,
    usdcMint: PublicKey
  ) {
    const [auctionPda] = findSlotAuctionPDA(slot);

    return this.program.methods
      .createAuction(
        title,
        description,
        category,
        basePrice,
        startsAt,
        durationSeconds,
        nftRequired,
        nftCollection
      )
      .accountsPartial({
        creator,
        slot,
        auction: auctionPda,
        escrow,
        usdcMint,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: SystemProgram.programId,
      });
  }

  /**
   * Activate an auction (mark it as active)
   */
  activateAuction(creator: PublicKey, auction: PublicKey) {
    return this.program.methods.activateAuction().accountsPartial({
      creator,
      auction,
    });
  }

  /**
   * Cancel an auction
   */
  cancelAuction(creator: PublicKey, auction: PublicKey, slot: PublicKey) {
    return this.program.methods.cancelAuction().accountsPartial({
      creator,
      auction,
      slot,
    });
  }

  /**
   * Place a bid on an auction
   */
  placeBid(
    bidAmount: BN,
    bidder: PublicKey,
    auction: PublicKey,
    escrow: PublicKey,
    bidderUsdcAccount: PublicKey,
    previousHighestBid: PublicKey | null,
    nftMetadata: PublicKey | null,
    nftTokenAccount: PublicKey | null,
    usdcMint: PublicKey
  ) {
    const [platformConfigPda] = findPlatformConfigPDA();
    const [feeVaultPda] = findFeeVaultPDA(platformConfigPda);
    const [feeVaultTokenAccount] = findFeeVaultPDA(platformConfigPda); // This should be the actual token account
    const [bidPda] = findBidPDA(auction, bidder);

    return this.program.methods.placeBid(bidAmount).accountsPartial({
      bidder,
      auction,
      escrow,
      bidderUsdcAccount,
      bid: bidPda,
      platformConfig: platformConfigPda,
      feeVault: feeVaultPda,
      feeVaultTokenAccount,
      previousHighestBid,
      nftMetadata,
      nftTokenAccount,
      usdcMint,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      rent: SystemProgram.programId,
    });
  }

  /**
   * Refund a bid (for outbid bidders)
   */
  refundBid(
    bidder: PublicKey,
    bid: PublicKey,
    auction: PublicKey,
    escrow: PublicKey,
    bidderUsdcAccount: PublicKey,
    usdcMint: PublicKey
  ) {
    return this.program.methods.refundBid().accountsPartial({
      bidder,
      bid,
      auction,
      escrow,
      bidderUsdcAccount,
      usdcMint,
      tokenProgram: TOKEN_PROGRAM_ID,
    });
  }

  /**
   * End an auction after the duration has passed
   */
  endAuction(
    creator: PublicKey,
    auction: PublicKey,
    slot: PublicKey,
    escrow: PublicKey,
    creatorUsdcAccount: PublicKey,
    usdcMint: PublicKey
  ) {
    return this.program.methods.endAuction().accountsPartial({
      creator,
      auction,
      slot,
      escrow,
      creatorUsdcAccount,
      usdcMint,
      tokenProgram: TOKEN_PROGRAM_ID,
    });
  }

  /**
   * Deliver content after auction
   */
  deliverContent(contentUri: string, creator: PublicKey, auction: PublicKey) {
    const [contentDeliveryPda] = findContentDeliveryPDA(auction);

    return this.program.methods.deliverContent(contentUri).accountsPartial({
      creator,
      auction,
      contentDelivery: contentDeliveryPda,
      systemProgram: SystemProgram.programId,
    });
  }

  /**
   * Request a revision for delivered content
   */
  requestRevision(
    description: string,
    requester: PublicKey,
    auction: PublicKey,
    slot: PublicKey
  ) {
    const [revisionCounterPda] = findRevisionCounterPDA(auction);
    // Default to revision 0, the counter will be updated
    const [revisionRequestPda] = findRevisionRequestPDA(auction, 0);

    return this.program.methods.requestRevision(description).accountsPartial({
      requester,
      auction,
      slot,
      revisionCounter: revisionCounterPda,
      revisionRequest: revisionRequestPda,
      systemProgram: SystemProgram.programId,
    });
  }

  /**
   * Complete a revision
   */
  completeRevision(
    creator: PublicKey,
    auction: PublicKey,
    revisionRequest: PublicKey
  ) {
    return this.program.methods.completeRevision().accountsPartial({
      creator,
      auction,
      revisionRequest,
    });
  }

  /**
   * Confirm delivery (accept or reject)
   */
  confirmDelivery(
    action: { accept: {} } | { reject: {} },
    winner: PublicKey,
    auction: PublicKey,
    slot: PublicKey,
    contentDelivery: PublicKey
  ) {
    return this.program.methods.confirmDelivery(action).accountsPartial({
      winner,
      auction,
      slot,
      contentDelivery,
    });
  }

  /**
   * Brand Campaign Platform
   */

  /**
   * Create a brand campaign
   */
  createBrandCampaign(
    campaignId: string,
    configHash: string,
    brandWallet: PublicKey
  ) {
    const [campaignPda] = findCampaignPDA(campaignId);

    return this.program.methods
      .createBrandCampaign(campaignId, configHash)
      .accountsPartial({
        brandWallet,
        campaign: campaignPda,
        systemProgram: SystemProgram.programId,
      });
  }

  /**
   * Initialize campaign escrow
   */
  initializeCampaignEscrow(
    campaignId: string,
    totalBudget: BN,
    brandWallet: PublicKey,
    brandTokenAccount: PublicKey,
    usdcMint: PublicKey
  ) {
    const [campaignPda] = findCampaignPDA(campaignId);
    const [campaignEscrowPda] = findCampaignEscrowPDA(campaignId);
    const [escrowTokenAccountPda] = findEscrowTokenAccountPDA(campaignId);

    return this.program.methods
      .initializeCampaignEscrow(campaignId, totalBudget)
      .accountsPartial({
        brandWallet,
        campaign: campaignPda,
        campaignEscrow: campaignEscrowPda,
        brandTokenAccount,
        escrowTokenAccount: escrowTokenAccountPda,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SystemProgram.programId,
      });
  }

  /**
   * Add a creator to a brand campaign
   */
  addCreatorToBrandCampaign(
    campaignId: string,
    creatorId: string,
    basePayment: BN,
    maxBonus: BN,
    brandWallet: PublicKey,
    creatorWallet: PublicKey
  ) {
    const [campaignPda] = findCampaignPDA(campaignId);
    const [campaignEscrowPda] = findCampaignEscrowPDA(campaignId);
    const [creatorPaymentPda] = findCreatorPaymentPDA(campaignId, creatorId);

    return this.program.methods
      .addCreatorToBrandCampaign(campaignId, creatorId, basePayment, maxBonus)
      .accountsPartial({
        brandWallet,
        creatorWallet,
        campaign: campaignPda,
        campaignEscrow: campaignEscrowPda,
        creatorPayment: creatorPaymentPda,
        systemProgram: SystemProgram.programId,
      });
  }

  /**
   * Pay base payment to creator
   */
  payBasePayment(
    campaignId: string,
    creatorId: string,
    platformAuthority: PublicKey,
    creatorTokenAccount: PublicKey
  ) {
    const [campaignPda] = findCampaignPDA(campaignId);
    const [campaignEscrowPda] = findCampaignEscrowPDA(campaignId);
    const [escrowTokenAccountPda] = findEscrowTokenAccountPDA(campaignId);
    const [creatorPaymentPda] = findCreatorPaymentPDA(campaignId, creatorId);

    return this.program.methods
      .payBasePayment(campaignId, creatorId)
      .accountsPartial({
        platformAuthority,
        campaign: campaignPda,
        campaignEscrow: campaignEscrowPda,
        creatorPayment: creatorPaymentPda,
        escrowTokenAccount: escrowTokenAccountPda,
        creatorTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      });
  }

  /**
   * Pay bonus to creator
   */
  payBonus(
    campaignId: string,
    creatorId: string,
    bonusAmount: BN,
    platformAuthority: PublicKey,
    creatorTokenAccount: PublicKey
  ) {
    const [campaignPda] = findCampaignPDA(campaignId);
    const [campaignEscrowPda] = findCampaignEscrowPDA(campaignId);
    const [escrowTokenAccountPda] = findEscrowTokenAccountPDA(campaignId);
    const [creatorPaymentPda] = findCreatorPaymentPDA(campaignId, creatorId);

    return this.program.methods
      .payBonus(campaignId, creatorId, bonusAmount)
      .accountsPartial({
        platformAuthority,
        campaign: campaignPda,
        campaignEscrow: campaignEscrowPda,
        creatorPayment: creatorPaymentPda,
        escrowTokenAccount: escrowTokenAccountPda,
        creatorTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      });
  }

  /**
   * Update campaign status
   */
  updateBrandCampaignStatus(
    newStatus: number,
    campaign: PublicKey,
    brandWallet: PublicKey
  ) {
    return this.program.methods
      .updateBrandCampaignStatus(newStatus)
      .accountsPartial({
        campaign,
        brandWallet,
      });
  }

  /**
   * Reclaim remaining funds
   */
  reclaimRemainingFunds(
    campaignId: string,
    brandWallet: PublicKey,
    brandTokenAccount: PublicKey
  ) {
    const [campaignPda] = findCampaignPDA(campaignId);
    const [campaignEscrowPda] = findCampaignEscrowPDA(campaignId);
    const [escrowTokenAccountPda] = findEscrowTokenAccountPDA(campaignId);

    return this.program.methods
      .reclaimRemainingFunds(campaignId)
      .accountsPartial({
        brandWallet,
        campaign: campaignPda,
        campaignEscrow: campaignEscrowPda,
        escrowTokenAccount: escrowTokenAccountPda,
        brandTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      });
  }

  /**
   * Verify brand campaign
   */
  verifyBrandCampaign(configHash: string, campaign: PublicKey) {
    return this.program.methods
      .verifyBrandCampaign(configHash)
      .accountsPartial({
        campaign,
      });
  }
}
