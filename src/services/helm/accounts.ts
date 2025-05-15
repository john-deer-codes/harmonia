// File: src//services/helm/accounts.ts

import { PublicKey } from "@solana/web3.js";
import { Buffer } from "buffer";
import { HELM_PROGRAM_ID } from "./program";
import * as anchor from "@coral-xyz/anchor";

/**
 * Find Twitter Account PDA
 * @param twitterId - Twitter account ID
 * @returns [PublicKey, number] - PDA and bump
 */
export function findTwitterAccountPDA(twitterId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("twitter-account"), Buffer.from(twitterId)],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Admin List PDA
 * @param twitterId - Twitter account ID
 * @returns [PublicKey, number] - PDA and bump
 */
export function findAdminListPDA(twitterId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("admin-list"), Buffer.from(twitterId)],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Creator List PDA
 * @param twitterId - Twitter account ID
 * @returns [PublicKey, number] - PDA and bump
 */
export function findCreatorListPDA(twitterId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("creator-list"), Buffer.from(twitterId)],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Content PDA
 * @param twitterAccount - Twitter account public key
 * @param author - Content author public key
 * @param contentHash - Content hash as Buffer
 * @returns [PublicKey, number] - PDA and bump
 */
export function findContentPDA(
  twitterAccount: PublicKey,
  author: PublicKey,
  contentHash: Buffer
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("content"),
      twitterAccount.toBuffer(),
      author.toBuffer(),
      contentHash,
    ],
    HELM_PROGRAM_ID
  );
}

/**
 * Create content hash from string
 * @param content - Content string
 * @returns Buffer - Content hash
 */
export function createContentHash(content: string): Buffer {
  const { keccak_256 } = require("js-sha3");
  return Buffer.from(keccak_256(content), "hex");
}

// ================ NEW FUNCTIONS ================

/**
 * Find Platform Config PDA
 * @returns [PublicKey, number] - PDA and bump
 */
export function findPlatformConfigPDA(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("platform-config")],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Fee Vault PDA
 * @param platformConfig - Platform config public key
 * @returns [PublicKey, number] - PDA and bump
 */
export function findFeeVaultPDA(
  platformConfig: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("fee-vault"), platformConfig.toBuffer()],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Content Slot PDA
 * @param creator - Creator's public key
 * @param slotDate - Slot date as BN
 * @returns [PublicKey, number] - PDA and bump
 */
export function findContentSlotPDA(
  creator: PublicKey,
  slotDate: anchor.BN
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("content-slot"),
      creator.toBuffer(),
      slotDate.toArrayLike(Buffer, "le", 8),
    ],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Slot Auction PDA
 * @param slotPDA - Content slot PDA
 * @returns [PublicKey, number] - PDA and bump
 */
export function findSlotAuctionPDA(slotPDA: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("slot-auction"), slotPDA.toBuffer()],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Bid PDA
 * @param auctionPDA - Auction PDA
 * @param bidder - Bidder's public key
 * @returns [PublicKey, number] - PDA and bump
 */
export function findBidPDA(
  auctionPDA: PublicKey,
  bidder: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("bid"), auctionPDA.toBuffer(), bidder.toBuffer()],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Content Delivery PDA
 * @param auctionPDA - Auction PDA
 * @returns [PublicKey, number] - PDA and bump
 */
export function findContentDeliveryPDA(
  auctionPDA: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("content-delivery"), auctionPDA.toBuffer()],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Revision Counter PDA
 * @param auctionPDA - Auction PDA
 * @returns [PublicKey, number] - PDA and bump
 */
export function findRevisionCounterPDA(
  auctionPDA: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("revision-counter"), auctionPDA.toBuffer()],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Revision Request PDA
 * @param auctionPDA - Auction PDA
 * @param revisionNumber - Revision number (count) as number or BN
 * @returns [PublicKey, number] - PDA and bump
 */
export function findRevisionRequestPDA(
  auctionPDA: PublicKey,
  revisionNumber: number | anchor.BN
): [PublicKey, number] {
  const revisionNumberBN =
    revisionNumber instanceof anchor.BN
      ? revisionNumber
      : new anchor.BN(revisionNumber);

  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("revision"),
      auctionPDA.toBuffer(),
      revisionNumberBN.toArrayLike(Buffer, "le", 1),
    ],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Campaign PDA
 * @param campaignId - Campaign ID string
 * @returns [PublicKey, number] - PDA and bump
 */
export function findCampaignPDA(campaignId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("campaign"), Buffer.from(campaignId)],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Campaign Escrow PDA
 * @param campaignId - Campaign ID string
 * @returns [PublicKey, number] - PDA and bump
 */
export function findCampaignEscrowPDA(campaignId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("campaign_escrow"), Buffer.from(campaignId)],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Escrow Token Account PDA
 * @param campaignId - Campaign ID string
 * @returns [PublicKey, number] - PDA and bump
 */
export function findAuctionEscrowTokenAccountPDA(
  auctionPDA: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("escrow-token-account"), auctionPDA.toBuffer()],
    HELM_PROGRAM_ID
  );
}

/**
 * Find Creator Payment PDA
 * @param campaignId - Campaign ID string
 * @param creatorId - Creator ID string
 * @returns [PublicKey, number] - PDA and bump
 */
export function findCreatorPaymentPDA(
  campaignId: string,
  creatorId: string
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("creator_payment"),
      Buffer.from(campaignId),
      Buffer.from(creatorId),
    ],
    HELM_PROGRAM_ID
  );
}
