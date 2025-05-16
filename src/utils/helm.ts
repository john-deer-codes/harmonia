import { PublicKey } from "@solana/web3.js";

// Get USDC mint (on mainnet it's this address,
// but for testing you might use a different one)

//       const usdcMint = new PublicKey(
//         "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
//       );

// DEMO USDC ACCOUNT
export const USDCMINT = new PublicKey(
  "AjfdfsTe57eQ6ti98gZwG1oC3hxVLkYFboEvxuHpBopp"
);

//// Devnet own
// export const USDCMINT = new PublicKey(
//   "AjfdfsTe57eQ6ti98gZwG1oC3hxVLkYFboEvxuHpBopp"
// );
