// src/hooks/helm/campaign-management-data-access.tsx
"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import {
  Cluster,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { BN } from "@coral-xyz/anchor";
import toast from "react-hot-toast";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { useCluster } from "@/components/cluster/cluster-data-access";
import { useHelmProgram } from "./helm-program-data-access";
import { draftStorage } from "@/utils/localStorage";
import { PaginatedResponse } from "@/lib/db/services/common";

// Campaign Types
type CampaignDifficulty = "easy" | "medium" | "hard";
export type CampaignType = "open" | "approval" | "bounty";
export type CampaignStatus =
  | "draft"
  | "upcoming"
  | "accepting_apps"
  | "reviewing"
  | "active"
  | "paused"
  | "cancelled"
  | "ended";

export type Campaign = {
  id: string;
  name: string;
  description: string;
  contentGuidelines?: string;
  budget: number;
  startDate: string;
  endDate: string;
  tags: string[];
  campaignType: CampaignType;
  maxCreators?: number;
  maxSubmissions?: number;
  baseFee: number;
  prizes?: Array<{
    rank: number;
    amount: number;
    label: string;
  }>;
  enablePerformanceBonus: boolean;
  engagementMetrics?: any[];
  minFollowers: number;
  audienceType?: string;
  preferredTimezone?: string;
  creatorCategories?: string[];
  verifiedOnly: boolean;
  exclusivity: boolean;
  exclusivityDays?: number;
  contentApproval: boolean;
  maxRevisions: number;
  requireProof: boolean;
  restrictContentTypes: boolean;
  allowedContentTypes?: string[];
  configHash: string;
  blockchainCampaignId?: string;
  status: CampaignStatus;
  ownerId: string;
  teamId?: string;
  createdAt: string;
  updatedAt: string;

  // Computed fields
  applicationCount?: number;
  approvedCreatorCount?: number;
  contentCount?: number;
  isActive?: boolean;
  daysRemaining?: number;
  availableSlots?: number;

  // UI specific fields
  brandName?: string;
  brandLogo?: string;
  brandVerified?: boolean;
  featured?: boolean;
  difficulty?: CampaignDifficulty;
  estimatedTime?: number;
  region?: string;
  requirements?: string[];
  contentExamples?: string[];

  // New fields
  applicationStartDate: string;
  applicationEndDate: string;
};

export interface CreateCampaignData {
  ownerId: string;
  campaignId: string;
  name: string;
  description: string;
  contentGuidelines?: string;
  budget: number;
  startDate: string;
  endDate: string;
  applicationStartDate: string;
  applicationEndDate: string;
  tags?: string[];
  campaignType: CampaignType;
  maxCreators?: number;
  maxSubmissions: number;
  baseFee: number;
  prizes?: Array<{
    rank: number;
    amount: number;
    label: string;
  }>;
  enablePerformanceBonus: boolean;
  engagementMetrics?: any[];
  minFollowers: number;
  audienceType?: string;
  preferredTimezone?: string;
  creatorCategories?: string[];
  verifiedOnly: boolean;
  exclusivity: boolean;
  exclusivityDays?: number;
  contentApproval: boolean;
  maxRevisions: number;
  requireProof: boolean;
  restrictContentTypes: boolean;
  allowedContentTypes?: string[];
  configHash: string;
  blockchainCampaignId?: string;
  teamId?: string;
}

interface UserApplicationsParams {
  page?: number;
  limit?: number;
  orderBy?: "createdAt" | "updatedAt";
  orderDirection?: "asc" | "desc";
}

export interface ApplicationData {
  id: string;
  campaignId: string;
  applicantId: string;
  status: "pending" | "approved" | "rejected";
  pitch?: string;
  mediaLinks: string[];
  engagementStats: any;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
  campaign: {
    id: string;
    name: string;
    description: string;
    baseFee: number;
    bonusFee: number;
    status: string;
    endDate: string;
    owner: {
      name: string;
      profileImageUrl: string;
      username: string;
    };
    draftId: string;
  };
}

// Calculate total potential earnings for different campaign types
export function calculateTotalEarnings(campaign: Campaign | null): number {
  if (!campaign) return 0;

  if (campaign.campaignType === "bounty") {
    // Sum of all prizes in the bounty, converting from micro-units
    const totalInMicroUnits = (campaign.prizes || []).reduce(
      (sum, prize) => sum + (prize.amount || 0),
      0
    );
    return totalInMicroUnits / 1_000_000;
  }

  // Base fee + max performance bonus for other campaign types
  const maxBonusInMicroUnits = (campaign.engagementMetrics || []).reduce(
    (sum, metric) => sum + (metric.maxTotalPayout || 0),
    0
  );
  const baseFeeInDollars = campaign.baseFee || 0;
  const maxBonusInDollars = maxBonusInMicroUnits / 1_000_000;

  return baseFeeInDollars + maxBonusInDollars;
}

// Generate a hash for campaign config verification
const generateConfigHash = async (
  campaignData: CreateCampaignData
): Promise<string> => {
  try {
    // Create a string representation of the campaign configuration
    const campaignConfig = JSON.stringify({
      name: campaignData.name,
      description: campaignData.description,
      budget: campaignData.budget,
      startDate: campaignData.startDate,
      endDate: campaignData.endDate,
      campaignType: campaignData.campaignType,
      baseFee: campaignData.baseFee,
      engagementMetrics: campaignData.engagementMetrics?.filter(
        (m) => m.enabled
      ),
      tags: campaignData.tags,
      minFollowers: campaignData.minFollowers,
      audienceType: campaignData.audienceType,
      categories: campaignData.creatorCategories,
      verifiedOnly: campaignData.verifiedOnly,
      exclusivity: campaignData.exclusivity,
      exclusivityDays: campaignData.exclusivityDays,
      contentApproval: campaignData.contentApproval,
      maxRevisions: campaignData.maxRevisions,
      requireProof: campaignData.requireProof,
      allowedContentTypes: campaignData.restrictContentTypes
        ? campaignData.allowedContentTypes
        : null,
    });

    // Create a hash using the crypto API
    const encoder = new TextEncoder();
    const data = encoder.encode(campaignConfig);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);

    // Convert hash to hex string
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    return hashHex;
  } catch (error) {
    console.error("Error generating config hash:", error);
    // Fallback to a random string (only for demo purposes)
    return (
      Math.random().toString(36).substring(2, 15) +
      Math.random().toString(36).substring(2, 15)
    );
  }
};

// Helper function to derive campaign PDAs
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

// Helper to transform API campaign to UI campaign
const mapApiCampaignToUiCampaign = (apiCampaign: any): Campaign => {
  return {
    ...apiCampaign,
    budget: apiCampaign.budget / 1_000_000,
    baseFee: apiCampaign.baseFee ? apiCampaign.baseFee / 1_000_000 : 0,
    tags: apiCampaign.tags ? apiCampaign.tags : [],
    engagementMetrics: apiCampaign.engagementMetrics
      ? apiCampaign.engagementMetrics
      : [],
    creatorCategories: apiCampaign.creatorCategories
      ? apiCampaign.creatorCategories
      : [],
    allowedContentTypes: apiCampaign.allowedContentTypes
      ? apiCampaign.allowedContentTypes
      : [],
    prizes: apiCampaign.prizes ? apiCampaign.prizes : [],

    // TODO:

    // UI specific fields with defaults
    brandName: apiCampaign.brandName || "Unknown Brand",
    brandLogo: apiCampaign.brandLogo || "https://avatar.iran.liara.run/public",
    brandVerified: apiCampaign.brandVerified || false,
    featured: apiCampaign.featured || false,
    difficulty: apiCampaign.difficulty || "medium",
    estimatedTime: apiCampaign.estimatedTime || 0,
    region: apiCampaign.region || "global",
    requirements: apiCampaign.requirements || [],
    contentExamples: apiCampaign.contentExamples || [],
    applicationCount: apiCampaign.applicationCount,
    approvedCreatorCount: apiCampaign.approvedCreatorCount,
    submittedContentCount: apiCampaign.submittedContentCount,

    // New fields
    applicationStartDate: apiCampaign.applicationStartDate,
    applicationEndDate: apiCampaign.applicationEndDate,
  };
};

// Fetch all campaigns
export function useCampaigns(filters?: {
  ownerId?: string;
  teamId?: string;
  status?: string;
  campaignType?: string;
  activeOnly?: boolean;
  searchTerm?: string;
  hasAvailableSlots?: boolean;
  excludeApplied?: string;
  excludeOwned?: string;
  applicationEndDateAfter?: string;
  page?: number;
  limit?: number;
}) {
  const { cluster } = useCluster();

  return useQuery({
    queryKey: ["helm", "campaigns", { cluster, ...filters }],
    queryFn: async () => {
      try {
        // Build query params
        const params = new URLSearchParams();

        if (filters?.ownerId) params.append("ownerId", filters.ownerId);
        if (filters?.teamId) params.append("teamId", filters.teamId);
        if (filters?.status) params.append("status", filters.status);
        if (filters?.campaignType)
          params.append("campaignType", filters.campaignType);
        if (filters?.activeOnly) params.append("activeOnly", "true");
        if (filters?.searchTerm)
          params.append("searchTerm", filters.searchTerm);
        if (filters?.hasAvailableSlots)
          params.append("hasAvailableSlots", "true");
        if (filters?.excludeApplied)
          params.append("excludeApplied", filters.excludeApplied);
        if (filters?.excludeOwned)
          params.append("excludeOwned", filters.excludeOwned);
        if (filters?.applicationEndDateAfter)
          params.append(
            "applicationEndDateAfter",
            filters.applicationEndDateAfter
          );
        if (filters?.page) params.append("page", filters.page.toString());
        if (filters?.limit) params.append("limit", filters.limit.toString());

        const response = await fetch(`/api/campaigns?${params.toString()}`);
        if (!response.ok) {
          throw new Error("Failed to fetch campaigns");
        }

        const data = await response.json();
        // console.log(" data from pulling campaign");
        // console.dir(data, { depth: null });

        // Handle paginated response
        if (data.data && data.pagination) {
          return {
            ...data,
            data: data.data.map(mapApiCampaignToUiCampaign) as Campaign[],
          } as PaginatedResponse<Campaign>;
        }
      } catch (error) {
        console.error("Failed to fetch campaigns:", error);
        throw error;
      }
    },
  });
}

// Fetch a single campaign
export function useCampaign({ campaignId }: { campaignId: string }) {
  const { cluster } = useCluster();

  return useQuery({
    queryKey: ["helm", "campaign", { cluster, campaignId }],
    queryFn: async () => {
      try {
        if (!campaignId) return null;

        const response = await fetch(`/api/campaigns/${campaignId}`);
        if (!response.ok) {
          throw new Error("Failed to fetch campaign");
        }

        const data = await response.json();
        console.log(" fdafda ", data);
        return mapApiCampaignToUiCampaign(data);
      } catch (error) {
        console.error(`Failed to fetch campaign ${campaignId}:`, error);
        throw error;
      }
    },
    enabled: !!campaignId,
  });
}

// Create a new campaign with escrow
export function useCreateCampaignWithEscrow() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "create-campaign-with-escrow", { cluster }],
    mutationFn: async ({
      twitterId,
      campaignData,
      usdcMint,
      // brandTokenAccount,
    }: {
      twitterId: string;
      campaignData: CreateCampaignData;
      usdcMint: PublicKey;
      // brandTokenAccount: PublicKey;
    }) => {
      // if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Generate config hash from campaign details
        const configHash = await generateConfigHash(campaignData);

        // 2. Derive PDAs
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          programId
        );
        console.log(" lol ", twitterId, campaignData.campaignId);

        const { campaignPDA, campaignEscrowPDA, escrowTokenAccount } =
          deriveCampaignPDAs(programId, twitterId, campaignData.campaignId);

        // 3. Create campaign with escrow on blockchain
        const signature = "lol";
        // const signature = await program.methods
        //   .createCampaignWithEscrow(
        //     campaignData.campaignId,
        //     configHash,
        //     new BN(parseInt(campaignData.startDate)),
        //     new BN(parseInt(campaignData.endDate)),
        //     new BN(campaignData.budget * 1_000_000) // Convert to USDC decimals
        //   )
        //   .accountsPartial({
        //     campaign: campaignPDA,
        //     campaignEscrow: campaignEscrowPDA,
        //     twitterAccount: twitterAccountPDA,
        //     brandWallet: wallet,
        //     brandTokenAccount: brandTokenAccount,
        //     escrowTokenAccount: escrowTokenAccount,
        //     usdcMint: usdcMint,
        //     systemProgram: SystemProgram.programId,
        //     tokenProgram: TOKEN_PROGRAM_ID,
        //     rent: SYSVAR_RENT_PUBKEY,
        //   })
        //   .rpc({ skipPreflight: false });

        // 4. Save to database
        const dbResponse = await fetch("/api/campaigns", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...campaignData,
            configHash,
            blockchainCampaignId: campaignPDA.toString(),
          }),
        });

        if (!dbResponse.ok) {
          const errorData = await dbResponse.json();
          throw new Error(
            errorData.error || "Failed to save campaign to database"
          );
        }

        const dbData = await dbResponse.json();

        return {
          signature,
          campaignId: dbData.id || campaignData.campaignId,
          campaignPDA,
          campaignEscrowPDA,
          escrowTokenAccount,
        };
      } catch (error) {
        console.error("Failed to create campaign with escrow:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns"],
      });
      toast.success("Campaign created successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to create campaign: ${error.message}`);
    },
  });
}

// Update campaign status
export function useUpdateCampaignStatus() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "update-campaign-status", { cluster }],
    mutationFn: async ({
      campaignId,
      campaignPDA,
      twitterAccountPDA,
      status,
      blockchainStatus,
    }: {
      campaignId: string;
      campaignPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      status: CampaignStatus;
      blockchainStatus:
        | { active: {} }
        | { paused: {} }
        | { completed: {} }
        | { cancelled: {} };
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Update campaign status on blockchain
        const signature = await program.methods
          .updateCampaignStatus(blockchainStatus)
          .accountsPartial({
            campaign: campaignPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: wallet,
          })
          .rpc();

        // 2. Update status in database
        const response = await fetch(`/api/campaigns/${campaignId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || "Failed to update campaign status in database"
          );
        }

        return {
          signature,
          campaignId,
          campaignPDA,
        };
      } catch (error) {
        console.error("Failed to update campaign status:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: result.campaignId }],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns"],
      });
      toast.success("Campaign status updated successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update campaign status: ${error.message}`);
    },
  });
}

// Update campaign details
export function useUpdateCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      campaignId,
      updates,
    }: {
      campaignId: string;
      updates: Partial<{
        name: string;
        description: string;
        contentGuidelines: string;
        endDate: string;
        tags: string[];
        maxCreators: number;
        baseFee: number;
        enablePerformanceBonus: boolean;
        engagementMetrics: any[];
        audienceType: string;
        preferredTimezone: string;
        creatorCategories: string[];
        exclusivityDays: number;
        maxRevisions: number;
        allowedContentTypes: string[];
      }>;
    }) => {
      try {
        const response = await fetch(`/api/campaigns/${campaignId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updates),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to update campaign");
        }

        return await response.json();
      } catch (error) {
        console.error("Failed to update campaign:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: variables.campaignId }],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns"],
      });
      toast.success("Campaign updated successfully!");
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update campaign: ${error.message}`);
    },
  });
}

// Delete/Cancel campaign
export function useDeleteCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      campaignId,
      force = false,
    }: {
      campaignId: string;
      force?: boolean;
    }) => {
      try {
        const params = force ? "?force=true" : "";
        const response = await fetch(`/api/campaigns/${campaignId}${params}`, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to delete campaign");
        }

        return await response.json();
      } catch (error) {
        console.error("Failed to delete campaign:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns"],
      });

      const message = data.deleted
        ? "Campaign deleted successfully!"
        : data.cancelled
          ? "Campaign cancelled successfully!"
          : "Campaign operation completed!";

      toast.success(message);
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete campaign: ${error.message}`);
    },
  });
}

// Get campaign applications
export function useCampaignApplications({
  campaignId,
  page = 1,
  limit = 20,
  teamId,
  status,
  searchTerm,
}: {
  campaignId: string;
  page?: number;
  limit?: number;
  teamId?: string;
  status?: string;
  searchTerm?: string;
}) {
  const { cluster } = useCluster();

  return useQuery({
    queryKey: [
      "helm",
      "campaign-applications",
      { cluster, campaignId, page, limit, teamId, status, searchTerm },
    ],
    queryFn: async () => {
      try {
        if (!campaignId) return { data: [], pagination: {} };

        const params = new URLSearchParams({
          page: page.toString(),
          limit: limit.toString(),
        });
        if (teamId) params.append("teamId", teamId);
        if (status && status !== "all") params.append("status", status);
        if (searchTerm) params.append("searchTerm", searchTerm);

        const response = await fetch(
          `/api/campaigns/${campaignId}/applications?${params.toString()}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch applications");
        }

        const data = await response.json();
        return data;
      } catch (error) {
        console.error("Failed to fetch campaign applications:", error);
        throw error;
      }
    },
    enabled: !!campaignId && !!teamId,
  });
}

// Apply to a campaign
export function useApplyToCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      campaignId,
      pitch,
      mediaLinks,
      engagementStats,
      teamId,
      socialAccountId,
      provider,
    }: {
      campaignId: string;
      pitch: string;
      mediaLinks?: string[];
      engagementStats?: any;
      teamId?: string;
      socialAccountId: string;
      provider: string;
    }) => {
      try {
        const response = await fetch(
          `/api/campaigns/${campaignId}/applications`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              pitch,
              mediaLinks,
              engagementStats,
              teamId,
              socialAccountId,
              provider,
            }),
          }
        );
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to apply to campaign");
        }
        return await response.json();
      } catch (error) {
        console.error("Failed to apply to campaign:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: variables.campaignId }],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-applications",
          { campaignId: variables.campaignId },
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns"],
      });
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to apply to campaign: ${error.message}`);
    },
  });
}

// Review application (approve/reject)
export function useReviewApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      campaignId,
      applicationId,
      status,
      rejectionReason,
      teamId,
      reviewedBy,
    }: {
      campaignId: string;
      applicationId: string;
      status: "approved" | "rejected";
      rejectionReason?: string;
      teamId: string;
      reviewedBy: string;
    }) => {
      try {
        const response = await fetch(
          `/api/campaigns/${campaignId}/applications/${applicationId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              status,
              rejectionReason,
              teamId,
              reviewedBy,
            }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to review application");
        }

        return await response.json();
      } catch (error) {
        console.error("Failed to review application:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-applications",
          { campaignId: variables.campaignId },
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: variables.campaignId }],
      });
      toast.success(`Application ${variables.status} successfully!`);
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to review application: ${error.message}`);
    },
  });
}

// Get campaign content
export function useCampaignContent({
  campaignId,
  status,
  creatorId,
  type,
  page = 1,
  limit = 20,
}: {
  campaignId: string;
  status?: string;
  creatorId?: string;
  type?: string;
  page?: number;
  limit?: number;
}) {
  const { cluster } = useCluster();

  return useQuery({
    queryKey: [
      "helm",
      "campaign-content",
      { cluster, campaignId, status, creatorId, type, page, limit },
    ],
    queryFn: async () => {
      try {
        if (!campaignId) return { data: [], pagination: {} };

        const params = new URLSearchParams({
          page: page.toString(),
          limit: limit.toString(),
        });

        if (status) params.append("status", status);
        if (creatorId) params.append("creatorId", creatorId);
        if (type) params.append("type", type);

        const response = await fetch(
          `/api/campaigns/${campaignId}/content?${params.toString()}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch campaign content");
        }

        const data = await response.json();
        return data;
      } catch (error) {
        console.error("Failed to fetch campaign content:", error);
        throw error;
      }
    },
    enabled: !!campaignId,
  });
}

// Submit content for a campaign
export function useSubmitContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      campaignId,
      type,
      content,
      mediaMetadata,
    }: {
      campaignId: string;
      type: string;
      content: any;
      mediaMetadata?: any;
    }) => {
      try {
        const response = await fetch(`/api/campaigns/${campaignId}/content`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type,
            content,
            mediaMetadata,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to submit content");
        }

        return await response.json();
      } catch (error) {
        console.error("Failed to submit content:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-content",
          { campaignId: variables.campaignId },
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: variables.campaignId }],
      });
      toast.success("Content submitted successfully!");
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to submit content: ${error.message}`);
    },
  });
}

// Get specific content
export function useCampaignContentItem({
  campaignId,
  contentId,
}: {
  campaignId: string;
  contentId: string;
}) {
  const { cluster } = useCluster();

  return useQuery({
    queryKey: [
      "helm",
      "campaign-content-item",
      { cluster, campaignId, contentId },
    ],
    queryFn: async () => {
      try {
        if (!campaignId || !contentId) return null;

        const response = await fetch(
          `/api/campaigns/${campaignId}/content/${contentId}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch content item");
        }

        const data = await response.json();
        return data;
      } catch (error) {
        console.error("Failed to fetch content item:", error);
        throw error;
      }
    },
    enabled: !!campaignId && !!contentId,
  });
}

// Update content status (approve/reject/publish)
export function useUpdateContentStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      campaignId,
      contentId,
      status,
      rejectionReason,
      metadata,
    }: {
      campaignId: string;
      contentId: string;
      status: "approved" | "rejected" | "published" | "pending_approval";
      rejectionReason?: string;
      metadata?: {
        tweetIds?: string[];
        transactionHash?: string;
        engagementMetrics?: any;
        paymentAmount?: number;
        paymentTxHash?: string;
      };
    }) => {
      try {
        const response = await fetch(
          `/api/campaigns/${campaignId}/content/${contentId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              status,
              rejectionReason,
              metadata,
            }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to update content status");
        }

        return await response.json();
      } catch (error) {
        console.error("Failed to update content status:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-content",
          { campaignId: variables.campaignId },
        ],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-content-item",
          { campaignId: variables.campaignId, contentId: variables.contentId },
        ],
      });
      toast.success(`Content ${variables.status} successfully!`);
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update content status: ${error.message}`);
    },
  });
}

// Add creator to campaign (blockchain + database)
export function useAddCreatorToCampaign() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "add-creator-to-campaign", { cluster }],
    mutationFn: async ({
      campaignId,
      campaignPDA,
      campaignEscrowPDA,
      twitterAccountPDA,
      creatorWallet,
      creatorId,
      basePayment,
      maxBonus,
    }: {
      campaignId: string;
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      creatorWallet: PublicKey;
      creatorId: string;
      basePayment: number;
      maxBonus: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Derive creator payment PDA
        const [creatorPaymentPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("creator-payment"),
            twitterAccountPDA.toBuffer(),
            campaignPDA.toBuffer(),
            Buffer.from(creatorId),
          ],
          programId
        );

        // 2. Add creator to campaign on blockchain
        const signature = await program.methods
          .addCreatorToCampaign(
            creatorId,
            new BN(basePayment * 1_000_000), // Convert to USDC decimals
            new BN(maxBonus * 1_000_000)
          )
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            creatorWallet: creatorWallet,
            brandWallet: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        // 3. The database operation should already be handled by the review application function
        // This is typically called after approving an application

        return {
          signature,
          campaignId,
          campaignPDA,
          creatorPaymentPDA,
        };
      } catch (error) {
        console.error("Failed to add creator to campaign:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: result.campaignId }],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-applications",
          { campaignId: result.campaignId },
        ],
      });
      toast.success("Creator added to campaign successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to add creator to campaign: ${error.message}`);
    },
  });
}

// Pay base payment to creator
export function usePayBasePayment() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "pay-base-payment", { cluster }],
    mutationFn: async ({
      campaignId,
      contentId,
      campaignPDA,
      campaignEscrowPDA,
      creatorPaymentPDA,
      twitterAccountPDA,
      escrowTokenAccount,
      creatorTokenAccount,
      creatorWallet,
      usdcMint,
    }: {
      campaignId: string;
      contentId: string;
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      creatorPaymentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      escrowTokenAccount: PublicKey;
      creatorTokenAccount: PublicKey;
      creatorWallet: PublicKey;
      usdcMint: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Pay base payment on blockchain
        const signature = await program.methods
          .payBasePayment()
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: escrowTokenAccount,
            creatorTokenAccount: creatorTokenAccount,
            creatorWallet: creatorWallet,
            authority: wallet,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        // 2. Update content with payment info in database
        const response = await fetch(
          `/api/campaigns/${campaignId}/content/${contentId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              status: "published",
              metadata: {
                paymentTxHash: signature,
                transactionHash: signature,
              },
            }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || "Failed to update payment info in database"
          );
        }

        return {
          signature,
          campaignId,
          contentId,
          campaignPDA,
          campaignEscrowPDA,
          creatorPaymentPDA,
        };
      } catch (error) {
        console.error("Failed to pay base payment:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-content",
          { campaignId: result.campaignId },
        ],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-content-item",
          { campaignId: result.campaignId, contentId: result.contentId },
        ],
      });
      toast.success("Base payment processed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to process base payment: ${error.message}`);
    },
  });
}

// Pay bonus to creator
export function usePayBonus() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "pay-bonus", { cluster }],
    mutationFn: async ({
      campaignId,
      contentId,
      campaignPDA,
      campaignEscrowPDA,
      creatorPaymentPDA,
      twitterAccountPDA,
      escrowTokenAccount,
      creatorTokenAccount,
      creatorWallet,
      usdcMint,
      bonusAmount,
    }: {
      campaignId: string;
      contentId: string;
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      creatorPaymentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      escrowTokenAccount: PublicKey;
      creatorTokenAccount: PublicKey;
      creatorWallet: PublicKey;
      usdcMint: PublicKey;
      bonusAmount: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Pay bonus on blockchain
        const signature = await program.methods
          .payBonus(new BN(bonusAmount * 1_000_000)) // Convert to USDC decimals
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: escrowTokenAccount,
            creatorTokenAccount: creatorTokenAccount,
            creatorWallet: creatorWallet,
            authority: wallet,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        // 2. Update content with bonus payment info in database
        const response = await fetch(
          `/api/campaigns/${campaignId}/content/${contentId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              status: "published",
              metadata: {
                paymentAmount: bonusAmount,
                paymentTxHash: signature,
              },
            }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || "Failed to update bonus payment info in database"
          );
        }

        return {
          signature,
          campaignId,
          contentId,
          campaignPDA,
          campaignEscrowPDA,
          creatorPaymentPDA,
        };
      } catch (error) {
        console.error("Failed to pay bonus:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-content",
          { campaignId: result.campaignId },
        ],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-content-item",
          { campaignId: result.campaignId, contentId: result.contentId },
        ],
      });
      toast.success("Bonus payment processed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to process bonus payment: ${error.message}`);
    },
  });
}

// Reclaim remaining funds
export function useReclaimRemainingFunds() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "reclaim-remaining-funds", { cluster }],
    mutationFn: async ({
      campaignId,
      campaignPDA,
      campaignEscrowPDA,
      twitterAccountPDA,
      escrowTokenAccount,
      brandTokenAccount,
      usdcMint,
    }: {
      campaignId: string;
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      escrowTokenAccount: PublicKey;
      brandTokenAccount: PublicKey;
      usdcMint: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Reclaim remaining funds on blockchain
        const signature = await program.methods
          .reclaimRemainingFunds()
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: escrowTokenAccount,
            brandTokenAccount: brandTokenAccount,
            brandWallet: wallet,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        // 2. Update campaign status in database to ended
        const response = await fetch(`/api/campaigns/${campaignId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: "ended",
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || "Failed to update campaign status in database"
          );
        }

        return {
          signature,
          campaignId,
          campaignPDA,
          campaignEscrowPDA,
        };
      } catch (error) {
        console.error("Failed to reclaim remaining funds:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: result.campaignId }],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns"],
      });
      toast.success("Remaining funds reclaimed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to reclaim remaining funds: ${error.message}`);
    },
  });
}

// Get user's applications across all campaigns
export function useUserApplications({
  page = 1,
  limit = 20,
  orderBy = "createdAt",
  orderDirection = "desc",
}: UserApplicationsParams) {
  const { cluster } = useCluster();

  return useQuery<PaginatedResponse<ApplicationData>>({
    queryKey: [
      "helm",
      "user-applications",
      {
        cluster,
        page,
        limit,
        orderBy,
        orderDirection,
      },
    ],
    queryFn: async () => {
      const userId = await draftStorage.getCurrentUserId();

      if (!userId) {
        return {
          data: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
            hasNext: false,
            hasPrev: false,
          },
        };
      }

      const params = new URLSearchParams({
        userId,
        page: page.toString(),
        limit: limit.toString(),
        orderBy,
        orderDirection,
      });

      const response = await fetch(
        `/api/campaigns/applications?${params.toString()}`
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error ||
            `HTTP ${response.status}: Failed to fetch user applications`
        );
      }

      const result = await response.json();
      // console.log(" from users applied to campaigns");
      // console.dir(result, { depth: null });
      return result;
    },
    enabled: true,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
    retry: (failureCount, error) => {
      // Don't retry on 4xx errors
      if (error instanceof Error && error.message.includes("HTTP 4")) {
        return false;
      }
      return failureCount < 3;
    },
  });
}

// Get available campaigns for creator
export function useAvailableCampaignsForCreator({
  creatorId,
  creatorProfile,
  page = 1,
  limit = 20,
}: {
  creatorId: string;
  creatorProfile?: {
    followerCount: number;
    isVerified: boolean;
    categories: string[];
    timezone?: string;
    audienceType?: string;
  };
  page?: number;
  limit?: number;
}) {
  return useCampaigns({
    activeOnly: true,
    excludeOwned: creatorId,
    excludeApplied: creatorId,
    hasAvailableSlots: true,
    page,
    limit,
  });
}

// Verify campaign config hash
export function useVerifyCampaign() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "verify-campaign", { cluster }],
    mutationFn: async ({
      campaignId,
      campaignPDA,
      twitterAccountPDA,
      configHash,
    }: {
      campaignId: string;
      campaignPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      configHash: string;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Verify campaign on blockchain
        const signature = await program.methods
          .verifyCampaign(configHash)
          .accountsPartial({
            campaign: campaignPDA,
            twitterAccount: twitterAccountPDA,
            verifier: wallet,
          })
          .rpc();

        // 2. Database doesn't need updating for verification

        return {
          signature,
          campaignId,
          campaignPDA,
        };
      } catch (error) {
        console.error("Failed to verify campaign:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaign", { campaignId: result.campaignId }],
      });
      toast.success("Campaign verified successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify campaign: ${error.message}`);
    },
  });
}

// Get campaign escrow info
export function useCampaignEscrow({
  twitterId,
  campaignId,
}: {
  twitterId: string;
  campaignId: string;
}) {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "campaign-escrow", { cluster, twitterId, campaignId }],
    queryFn: async () => {
      try {
        const { campaignEscrowPDA } = deriveCampaignPDAs(
          programId,
          twitterId,
          campaignId
        );

        const escrow =
          await program.account.campaignEscrow.fetch(campaignEscrowPDA);
        return {
          publicKey: campaignEscrowPDA,
          ...escrow,
        };
      } catch (error) {
        console.error(
          `Failed to fetch campaign escrow for ${campaignId}:`,
          error
        );
        throw error;
      }
    },
    enabled: !!twitterId && !!campaignId,
  });
}

// Get specific application by ID
export function useCampaignApplication({
  campaignId,
  applicationId,
}: {
  campaignId: string;
  applicationId: string;
}) {
  const { cluster } = useCluster();

  return useQuery({
    queryKey: [
      "helm",
      "campaign-application",
      { cluster, campaignId, applicationId },
    ],
    queryFn: async () => {
      try {
        if (!campaignId || !applicationId) return null;

        const response = await fetch(
          `/api/campaigns/${campaignId}/applications/${applicationId}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch application");
        }

        const data = await response.json();
        return data;
      } catch (error) {
        console.error("Failed to fetch application:", error);
        throw error;
      }
    },
    enabled: !!campaignId && !!applicationId,
  });
}

// Add this to your existing campaign-management-data-access.tsx file

// Types for the user campaign applications
interface UserCampaignApplicationsParams {
  userId: string;
  status?: "pending" | "approved" | "rejected";
  campaignId?: string;
  searchTerm?: string;
  minFollowers?: number;
  maxFollowers?: number;
  verifiedOnly?: boolean;
  page?: number;
  limit?: number;
  orderBy?: "createdAt" | "updatedAt";
  orderDirection?: "asc" | "desc";
}

export interface CampaignApplicationData {
  // Application info
  id: string;
  campaignId: string;
  status: "pending" | "approved" | "rejected";
  pitch?: string;
  mediaLinks: string[];
  engagementStats: any;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;

  // Applicant info
  applicant: {
    userId: string;
    username: string;
    name: string;
    profileImageUrl?: string;
    verified: boolean;
    verifiedType?: string;
    followerCount: number;
    followingCount: number;
    email?: string;
    timezone?: string;
  };

  // Campaign info
  campaign: {
    id: string;
    name: string;
    description: string;
    campaignType: CampaignType;
    baseFee: number;
    budget: number;
    startDate: string;
    endDate: string;
    status: CampaignStatus;
    maxCreators?: number;
    minFollowers: number;
    verifiedOnly: boolean;
    tags: string[];
    creatorCategories: string[];
    enablePerformanceBonus: boolean;
    engagementMetrics: any[];
    prizes?: any[];
    applicationCount: number;
    approvedCreatorCount: number;
    availableSlots?: number;
    daysRemaining: number;
    isActive: boolean;
  };

  // Campaign progress
  campaignProgress: {
    totalApplications: number;
    pendingApplications: number;
    approvedApplications: number;
    rejectedApplications: number;
    approvalRate: number;
  };
}

// Get all campaign applications for campaigns owned by a user
export function useUserCampaignApplications({
  userId,
  status = "pending",
  campaignId,
  searchTerm,
  minFollowers,
  maxFollowers,
  verifiedOnly,
  page = 1,
  limit = 20,
  orderBy = "createdAt",
  orderDirection = "desc",
}: UserCampaignApplicationsParams) {
  const { cluster } = useCluster();

  return useQuery<PaginatedResponse<CampaignApplicationData>>({
    queryKey: [
      "helm",
      "user-campaign-applications",
      {
        cluster,
        userId,
        status,
        campaignId,
        searchTerm,
        minFollowers,
        maxFollowers,
        verifiedOnly,
        page,
        limit,
        orderBy,
        orderDirection,
      },
    ],
    queryFn: async () => {
      if (!userId) {
        return {
          data: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
            hasNext: false,
            hasPrev: false,
          },
        };
      }

      const params = new URLSearchParams({
        userId,
        page: page.toString(),
        limit: limit.toString(),
        orderBy,
        orderDirection,
      });

      // Add optional filters
      if (status) params.append("status", status);
      if (campaignId) params.append("campaignId", campaignId);
      if (searchTerm) params.append("searchTerm", searchTerm);
      if (minFollowers !== undefined)
        params.append("minFollowers", minFollowers.toString());
      if (maxFollowers !== undefined)
        params.append("maxFollowers", maxFollowers.toString());
      if (verifiedOnly !== undefined)
        params.append("verifiedOnly", verifiedOnly.toString());

      const response = await fetch(
        `/api/campaigns/owner/applications?${params.toString()}`
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error ||
            `HTTP ${response.status}: Failed to fetch user campaign applications`
        );
      }

      const result = await response.json();
      console.log(" a brand unapproved campaign applications");
      console.dir(result, { depth: null });
      return result;
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: (failureCount, error) => {
      // Don't retry on 4xx errors
      if (error instanceof Error && error.message.includes("HTTP 4")) {
        return false;
      }
      return failureCount < 3;
    },
  });
}
