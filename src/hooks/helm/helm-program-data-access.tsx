// src/hooks/helm/helm-program-data-access.tsx

import { useCluster } from "@/components/cluster/cluster-data-access";
import { useAnchorProvider } from "@/components/solana/solana-provider";
import { useMemo } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { Cluster } from "@solana/web3.js";
import { getHelmProgram, getHelmProgramId } from "anchor/src/helm-exports";

export function useHelmProgram() {
  const { connection } = useConnection();
  const { cluster } = useCluster();
  const provider = useAnchorProvider();
  const programId = useMemo(
    () => getHelmProgramId(cluster.network as Cluster),
    [cluster]
  );
  const program = useMemo(
    () => getHelmProgram(provider, programId),
    [provider, programId]
  );

  return {
    program,
    programId,
    connection,
  };
}
