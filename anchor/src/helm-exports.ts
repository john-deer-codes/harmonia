// Here we export some useful types and functions for interacting with the Anchor program.
import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { Cluster, PublicKey } from "@solana/web3.js";
import HelmIDL from "../target/idl/helm.json";
import type { Helm } from "../target/types/helm";

// Re-export the generated IDL and type
export { Helm, HelmIDL };

// The programId is imported from the program IDL.
export const HELM_PROGRAM_ID = new PublicKey(HelmIDL.address);

// This is a helper function to get the Helm Anchor program.
export function getHelmProgram(provider: AnchorProvider, address?: PublicKey) {
  return new Program(
    {
      ...HelmIDL,
      address: address ? address.toBase58() : HelmIDL.address,
    } as Helm,
    provider
  );
}

// This is a helper function to get the program ID for the Helm program depending on the cluster.
export function getHelmProgramId(cluster: Cluster) {
  switch (cluster) {
    case "devnet":
    case "testnet":
      // This is the program ID for the Helm program on devnet and testnet.
      return new PublicKey("D9nBEe6FjDwub19rBUPUsThMqgBYF4aGCNaYBVcGr2zf");
    case "mainnet-beta":
    default:
      return HELM_PROGRAM_ID;
  }
}
