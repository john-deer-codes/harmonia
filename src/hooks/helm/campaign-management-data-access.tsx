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
export function calculateTotalEarnings(campaign: Campaign) {
  if (!campaign) return 0;

  if (campaign.campaignType === "bounty") {
    return (
      (campaign.prizes?.reduce((sum, prize) => sum + prize.amount, 0) || 0) /
      1_000_000
    );
  } else {
    const basePayment = campaign.baseFee || 0;
    const maxBonus =
      (campaign.engagementMetrics?.reduce(
        (sum, metric) => sum + (metric.value * metric.threshold || 0),
        0
      ) || 0) / 1_000_000;
    return basePayment + maxBonus;
  }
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

        // TODO: please check this;

        // // Handle direct array response
        // return Array.isArray(data)
        //   ? (data.map(mapApiCampaignToUiCampaign) as Campaign[])
        //   : ([] as Campaign[]);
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
      brandTokenAccount,
    }: {
      twitterId: string;
      campaignData: CreateCampaignData;
      usdcMint: PublicKey;
      brandTokenAccount: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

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
            campaignData: {
              ...campaignData,
              configHash,
              blockchainCampaignId: campaignPDA.toString(),
            },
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
}: {
  campaignId: string;
  page?: number;
  limit?: number;
}) {
  const { cluster } = useCluster();

  return useQuery({
    queryKey: [
      "helm",
      "campaign-applications",
      { cluster, campaignId, page, limit },
    ],
    queryFn: async () => {
      try {
        if (!campaignId) return { data: [], pagination: {} };

        const params = new URLSearchParams({
          page: page.toString(),
          limit: limit.toString(),
        });

        const response = await fetch(
          `/api/campaigns/${campaignId}/applications?${params.toString()}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch applications");
        }

        const data = await response.json();
        console.dir(data, { depth: null });
        return data;
      } catch (error) {
        console.error("Failed to fetch campaign applications:", error);
        throw error;
      }
    },
    enabled: !!campaignId,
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
    }: {
      campaignId: string;
      pitch: string;
      mediaLinks?: string[];
      engagementStats?: any;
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
      agreedBaseFee,
    }: {
      campaignId: string;
      applicationId: string;
      status: "approved" | "rejected";
      rejectionReason?: string;
      agreedBaseFee?: number;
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
              agreedBaseFee,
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
// // src/hooks/helm/campaign-management-data-access.tsx
// "use client";

// import { useWallet } from "@solana/wallet-adapter-react";
// import {
//   Cluster,
//   PublicKey,
//   SystemProgram,
//   SYSVAR_RENT_PUBKEY,
// } from "@solana/web3.js";
// import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
// import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
// import { BN } from "@coral-xyz/anchor";
// import toast from "react-hot-toast";
// import { useTransactionToast } from "@/components/ui/ui-layout";
// import { useCluster } from "@/components/cluster/cluster-data-access";
// import { useHelmProgram } from "./helm-program-data-access";
// import { CreateCampaignData } from "@/lib/db/services/campaign_service";

// type CampaignDifficulty = "easy" | "medium" | "hard";
// type CampaignType = "open" | "approval";
// type CampaignStatus = "active" | " paused" | " completed" | " cancelled";

// // Types
// export type Campaign = {
//   twitterId: string;
//   id: string;
//   name: string;
//   description: string;
//   contentGuidelines?: string;
//   budget: number;
//   startDate: string;
//   endDate: string;
//   tags: string[];
//   type: CampaignType;
//   estimatedTime: number;
//   maxCreators: number;
//   baseFee: number;
//   enablePerformanceBonus: boolean;
//   engagementMetrics?: any[];
//   minFollowers: number;
//   audienceType?: string;
//   preferredTimezone?: string;
//   creatorCategories?: string[];
//   verifiedOnly: boolean;
//   exclusivity: boolean;
//   exclusivityDays?: number;
//   contentApproval: boolean;
//   maxRevisions: number;
//   requireProof: boolean;
//   restrictContentTypes: boolean;
//   allowedContentTypes?: string[];
//   configHash: string;
//   teamId?: string;
//   status: CampaignStatus;
//   brandName: string;
//   brandLogo: string;
//   brandVerified: boolean;
//   createdAt: string;
//   updatedAt: string;
//   featured?: boolean;
//   bonusFee?: number;
//   region: string;
//   slots: number;
//   applicants: number;
//   difficulty: CampaignDifficulty;
//   blockchainCampaignId?: string;
//   applicationCount?: number;
//   approvedCreatorCount?: number;
//   contentCount?: number;
//   requirements?: string[];
//   contentExamples?: string[];
// };

// // Process blockchain campaigns into our UI format
// export const processBlockchainCampaigns = async (
//   blockchainData: Campaign[]
// ) => {
//   try {
//     return blockchainData.map((campaign) => {
//       // Format the data for our UI

//       return {
//         id: campaign.id,
//         name: campaign.name,
//         teamId: campaign.twitterId,
//         description: campaign.description || "No description available",
//         brandName: campaign.brandName || "Unknown Brand",
//         brandLogo: "/brands/default.png",
//         brandVerified: campaign.brandVerified,
//         type: campaign.type,
//         creatorCategories: campaign.creatorCategories, // Default category until we store this in metadata
//         tags: campaign.tags,
//         baseFee: campaign.baseFee || 0, // Convert from lamports to USDC
//         bonusFee: campaign.bonusFee ?? 0,
//         contentApproval: campaign.contentApproval,
//         contentGuidelines: campaign.contentGuidelines,
//         exclusivity: campaign.exclusivity,
//         exclusivityDays: campaign.exclusivityDays,
//         maxCreators: campaign.maxCreators,
//         maxRevisions: campaign.maxRevisions,
//         updatedAt: campaign.updatedAt,
//         engagementMetrics: campaign.engagementMetrics,

//         // bonusMetric: "engagement",
//         // bonusThreshold: 500,
//         audienceType: campaign.audienceType,
//         approvedCreatorCount: campaign.approvedCreatorCount,
//         applicationCount: campaign.applicationCount,
//         restrictContentTypes: campaign.restrictContentTypes,
//         contentCount: campaign.contentCount, //TODO: this will be content field on db
//         requireProof: campaign.requireProof,
//         configHash: campaign.configHash,
//         blockchainCampaignId: campaign.blockchainCampaignId,
//         enablePerformanceBonus: campaign.enablePerformanceBonus,
//         applicants: campaign.applicationCount,
//         slots: campaign.maxCreators || Number.MAX_VALUE,
//         createdAt: new Date(parseInt(campaign.createdAt))
//           .toISOString()
//           .split("T")[0],
//         startDate: new Date(parseInt(campaign.createdAt))
//           .toISOString()
//           .split("T")[0],
//         endDate: new Date(parseInt(campaign.endDate))
//           .toISOString()
//           .split("T")[0],
//         verifiedOnly: campaign.verifiedOnly,
//         minFollowers: campaign.minFollowers,
//         status: campaign.status,
//         featured: campaign.featured, //TODO: people pay to be featured
//         difficulty: campaign.difficulty, //TODO Be calculated based on Current User;
//         estimatedTime: campaign.estimatedTime ?? 0, // minutes //TODO To be calculated
//         allowedContentTypes: campaign.allowedContentTypes,
//         preferredTimezone: campaign.preferredTimezone, //TODO: to be looked int0
//         region: campaign.region, //TODO DB and form
//       } as Campaign;
//     });
//   } catch (error) {
//     console.error("Error processing blockchain campaigns:", error);
//     return [];
//   }
// };

// // Generate a hash for campaign config verification
// const generateConfigHash = async (
//   campaignData: CreateCampaignData
// ): Promise<string> => {
//   try {
//     // Create a string representation of the campaign configuration
//     const campaignConfig = JSON.stringify({
//       name: campaignData.name,
//       description: campaignData.description,
//       budget: campaignData.budget,
//       startDate: campaignData.startDate,
//       endDate: campaignData.endDate,
//       campaignType: campaignData.campaignType,
//       baseFee: campaignData.baseFee,
//       // maxBonus,
//       engagementMetrics: campaignData.engagementMetrics?.filter(
//         (m) => m.enabled
//       ),
//       tags: campaignData.tags,
//       minFollowers: campaignData.minFollowers,
//       audienceType: campaignData.audienceType,
//       categories: campaignData.creatorCategories,
//       verifiedOnly: campaignData.verifiedOnly,
//       exclusivity: campaignData.exclusivity,
//       exclusivityDays: campaignData.exclusivityDays,
//       contentApproval: campaignData.contentApproval,
//       maxRevisions: campaignData.maxRevisions,
//       requireProof: campaignData.requireProof,
//       allowedContentTypes: campaignData.restrictContentTypes
//         ? campaignData.allowedContentTypes
//         : null,
//     });

//     // Create a hash using the crypto API
//     const encoder = new TextEncoder();
//     const data = encoder.encode(campaignConfig);
//     const hashBuffer = await crypto.subtle.digest("SHA-256", data);

//     // Convert hash to hex string
//     const hashArray = Array.from(new Uint8Array(hashBuffer));
//     const hashHex = hashArray
//       .map((b) => b.toString(16).padStart(2, "0"))
//       .join("");

//     return hashHex;
//   } catch (error) {
//     console.error("Error generating config hash:", error);
//     // Fallback to a random string (only for demo purposes)
//     return (
//       Math.random().toString(36).substring(2, 15) +
//       Math.random().toString(36).substring(2, 15)
//     );
//   }
// };

// // Helper function to derive campaign PDAs
// function deriveCampaignPDAs(
//   programId: PublicKey,
//   twitterId: string,
//   campaignId: string
// ) {
//   const [campaignPDA] = PublicKey.findProgramAddressSync(
//     [Buffer.from("campaign"), Buffer.from(twitterId), Buffer.from(campaignId)],
//     programId
//   );

//   const [campaignEscrowPDA] = PublicKey.findProgramAddressSync(
//     [
//       Buffer.from("campaign-escrow"),
//       Buffer.from(twitterId),
//       Buffer.from(campaignId),
//     ],
//     programId
//   );

//   const [escrowTokenAccount] = PublicKey.findProgramAddressSync(
//     [
//       Buffer.from("escrow-token-account"),
//       Buffer.from(twitterId),
//       Buffer.from(campaignId),
//     ],
//     programId
//   );

//   return { campaignPDA, campaignEscrowPDA, escrowTokenAccount };
// }

// // Fetch all campaigns
// export function useCampaigns({ twitterId }: { twitterId: string }) {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();

//   return useQuery({
//     queryKey: ["helm", "campaigns", { cluster, twitterId }],
//     queryFn: async () => {
//       try {
//         if (!twitterId) return [];

//         const response = await fetch(`/api/campaigns`);
//         if (!response.ok) {
//           throw new Error("Failed to fetch campaigns");
//         }
//         const data = await response.json();
//         return data as Campaign[];
//       } catch (error) {
//         console.error("Failed to fetch campaigns:", error);
//         throw error;
//       }
//     },
//     enabled: !!twitterId, // Only run if twitterId is provided
//   });
// }

// // Fetch a single campaign
// export function useCampaign({
//   twitterId,
//   campaignId,
// }: {
//   twitterId: string;
//   campaignId: string;
// }) {
//   const { cluster } = useCluster();

//   return useQuery({
//     queryKey: ["helm", "campaign", { cluster, twitterId, campaignId }],
//     queryFn: async () => {
//       try {
//         if (!campaignId) return null;
//         const response = await fetch(`/api/campaigns/${campaignId}`);
//         if (!response.ok) {
//           throw new Error("Failed to fetch campaign");
//         }
//         const data = await response.json();
//         console.log(" data retrieved for campaign", campaignId);
//         console.log(data);
//         return {
//           ...data,
//           brandName: "Brandname To Be fixed",
//           budget: (data.budget) / 1_000_000
//         } as Campaign;
//       } catch (error) {
//         console.error(`Failed to fetch campaign ${campaignId}:`, error);
//         throw error;
//       }
//     },
//     enabled: !!twitterId && !!campaignId,
//   });
// }

// // Fetch campaign escrow
// export function useCampaignEscroww({
//   twitterId,
//   campaignId,
// }: {
//   twitterId: string;
//   campaignId: string;
// }) {
//   const { cluster } = useCluster();
//   const { program, programId } = useHelmProgram();

//   return useQuery({
//     queryKey: ["helm", "campaign-escrow", { cluster, twitterId, campaignId }],
//     queryFn: async () => {
//       try {
//         const { campaignEscrowPDA } = deriveCampaignPDAs(
//           programId,
//           twitterId,
//           campaignId
//         );

//         const escrow =
//           await program.account.campaignEscrow.fetch(campaignEscrowPDA);
//         return {
//           publicKey: campaignEscrowPDA,
//           ...escrow,
//         };
//       } catch (error) {
//         console.error(
//           `Failed to fetch campaign escrow for ${campaignId}:`,
//           error
//         );
//         throw error;
//       }
//     },
//     enabled: !!twitterId && !!campaignId,
//   });
// }

// // Create a new campaign with escrow
// export function useCreateCampaignWithEscrow() {
//   const { cluster } = useCluster();
//   const { program, programId } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "create-campaign-with-escrow", { cluster }],
//     mutationFn: async ({
//       twitterId,
//       campaignData,
//       usdcMint,
//       brandTokenAccount,
//     }: {
//       twitterId: string;
//       campaignData: CreateCampaignData;
//       usdcMint: PublicKey;
//       brandTokenAccount: PublicKey;
//     }) => {
//       /// First, we hash the campaign config
//       /// Then we store on the blockchain for verifiability
//       /// If and only if that is successful, do we store it on the db;

//       // 1. Hashing the values but still keeping them
//       // Generate config hash from campaign details
//       const configHash = await generateConfigHash(campaignData);

//       console.dir(campaignData, { depth: null });

//       // 2. Store the config on the blockchain
//       if (!wallet) throw new Error("Wallet not connected");
//       try {
//         // Derive PDAs
//         console.log(" twitter id ", twitterId);
//         const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
//           [Buffer.from("twitter-account"), Buffer.from(twitterId)],
//           programId
//         );

//         const { campaignPDA, campaignEscrowPDA, escrowTokenAccount } =
//           deriveCampaignPDAs(programId, twitterId, campaignData.campaignId);

//         // Create campaign with escrow
//         const signature = await program.methods
//           .createCampaignWithEscrow(
//             campaignData.campaignId,
//             configHash,
//             new BN(parseInt(campaignData.startDate)),
//             new BN(parseInt(campaignData.endDate)),
//             new BN(campaignData.budget)
//           )
//           .accountsPartial({
//             campaign: campaignPDA,
//             campaignEscrow: campaignEscrowPDA,
//             twitterAccount: twitterAccountPDA,
//             brandWallet: wallet,
//             brandTokenAccount: brandTokenAccount,
//             escrowTokenAccount: escrowTokenAccount,
//             usdcMint: usdcMint,
//             systemProgram: SystemProgram.programId,
//             tokenProgram: TOKEN_PROGRAM_ID,
//             rent: SYSVAR_RENT_PUBKEY,
//           })
//           .rpc({ skipPreflight: false });

//         // TODO:
//         // 3. Save to database
//         const dbResponse = await fetch("/api/campaigns", {
//           method: "POST",
//           headers: {
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({
//             campaignData: {
//               //  spread and add it to campaign data
//               ...campaignData,
//               configHash,
//               blockchainCampaignId: campaignPDA.toString(),
//             } as CreateCampaignData,
//           }),
//         });

//         if (!dbResponse.ok) {
//           throw new Error("Failed to save campaign to database");
//         }

//         // TODO:
//         // 4. Return the final thing created
//         return {
//           signature,
//           campaignPDA,
//           campaignEscrowPDA,
//           escrowTokenAccount,
//         };
//       } catch (error) {
//         console.error("Failed to create campaign with escrow:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result, variables) => {
//       // transactionToast(result.signature);
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({
//         queryKey: ["helm", "campaigns", { twitterId: variables.twitterId }],
//       });
//       toast.success("Campaign created successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to create campaign: ${error.message}`);
//     },
//   });
// }

// // Update campaign status
// export function useUpdateCampaignStatus() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "update-campaign-status", { cluster }],
//     mutationFn: async ({
//       campaignPDA,
//       twitterAccountPDA,
//       status,
//     }: {
//       campaignPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       status:
//         | { active: {} }
//         | { paused: {} }
//         | { completed: {} }
//         | { cancelled: {} };
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Update campaign status
//         const signature = await program.methods
//           .updateCampaignStatus(status)
//           .accountsPartial({
//             campaign: campaignPDA,
//             twitterAccount: twitterAccountPDA,
//             brandWallet: wallet,
//           })
//           .rpc();

//         return { signature, campaignPDA };
//       } catch (error) {
//         console.error("Failed to update campaign status:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       // Invalidate specific campaign query
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign",
//           { campaignPDA: result.campaignPDA.toString() },
//         ],
//       });
//       // Also invalidate all campaigns queries
//       queryClient.invalidateQueries({
//         queryKey: ["helm", "campaigns"],
//       });
//       toast.success("Campaign status updated successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to update campaign status: ${error.message}`);
//     },
//   });
// }

// // Verify campaign config hash
// export function useVerifyCampaign() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "verify-campaign", { cluster }],
//     mutationFn: async ({
//       campaignPDA,
//       twitterAccountPDA,
//       configHash,
//     }: {
//       campaignPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       configHash: string;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Verify campaign
//         const signature = await program.methods
//           .verifyCampaign(configHash)
//           .accountsPartial({
//             campaign: campaignPDA,
//             twitterAccount: twitterAccountPDA,
//             verifier: wallet,
//           })
//           .rpc();

//         return { signature, campaignPDA };
//       } catch (error) {
//         console.error("Failed to verify campaign:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       // Invalidate specific campaign query
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign",
//           { campaignPDA: result.campaignPDA.toString() },
//         ],
//       });
//       toast.success("Campaign verified successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to verify campaign: ${error.message}`);
//     },
//   });
// }

// // Add creator to campaign
// export function useAddCreatorToCampaign() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "add-creator-to-campaign", { cluster }],
//     mutationFn: async ({
//       campaignPDA,
//       campaignEscrowPDA,
//       twitterAccountPDA,
//       creatorWallet,
//       creatorId,
//       basePayment,
//       maxBonus,
//     }: {
//       campaignPDA: PublicKey;
//       campaignEscrowPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       creatorWallet: PublicKey;
//       creatorId: string;
//       basePayment: number;
//       maxBonus: number;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Derive creator payment PDA
//         const [creatorPaymentPDA] = PublicKey.findProgramAddressSync(
//           [
//             Buffer.from("creator-payment"),
//             twitterAccountPDA.toBuffer(),
//             campaignPDA.toBuffer(),
//             Buffer.from(creatorId),
//           ],
//           program.programId
//         );

//         // Add creator to campaign
//         const signature = await program.methods
//           .addCreatorToCampaign(
//             creatorId,
//             new BN(basePayment),
//             new BN(maxBonus)
//           )
//           .accountsPartial({
//             campaign: campaignPDA,
//             campaignEscrow: campaignEscrowPDA,
//             creatorPayment: creatorPaymentPDA,
//             twitterAccount: twitterAccountPDA,
//             creatorWallet: creatorWallet,
//             brandWallet: wallet,
//             systemProgram: SystemProgram.programId,
//           })
//           .rpc();

//         return { signature, campaignPDA, creatorPaymentPDA };
//       } catch (error) {
//         console.error("Failed to add creator to campaign:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       // Invalidate campaign query
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign",
//           { campaignPDA: result.campaignPDA.toString() },
//         ],
//       });
//       // Invalidate campaign escrow query
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign-escrow",
//           { campaignPDA: result.campaignPDA.toString() },
//         ],
//       });
//       toast.success("Creator added to campaign successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to add creator to campaign: ${error.message}`);
//     },
//   });
// }

// // Pay base payment to creator
// export function usePayBasePayment() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "pay-base-payment", { cluster }],
//     mutationFn: async ({
//       campaignPDA,
//       campaignEscrowPDA,
//       creatorPaymentPDA,
//       twitterAccountPDA,
//       escrowTokenAccount,
//       creatorTokenAccount,
//       creatorWallet,
//       usdcMint,
//     }: {
//       campaignPDA: PublicKey;
//       campaignEscrowPDA: PublicKey;
//       creatorPaymentPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       escrowTokenAccount: PublicKey;
//       creatorTokenAccount: PublicKey;
//       creatorWallet: PublicKey;
//       usdcMint: PublicKey;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Pay base payment
//         const signature = await program.methods
//           .payBasePayment()
//           .accountsPartial({
//             campaign: campaignPDA,
//             campaignEscrow: campaignEscrowPDA,
//             creatorPayment: creatorPaymentPDA,
//             twitterAccount: twitterAccountPDA,
//             escrowTokenAccount: escrowTokenAccount,
//             creatorTokenAccount: creatorTokenAccount,
//             creatorWallet: creatorWallet,
//             authority: wallet,
//             usdcMint: usdcMint,
//             tokenProgram: TOKEN_PROGRAM_ID,
//             systemProgram: SystemProgram.programId,
//           })
//           .rpc();

//         return {
//           signature,
//           campaignPDA,
//           campaignEscrowPDA,
//           creatorPaymentPDA,
//         };
//       } catch (error) {
//         console.error("Failed to pay base payment:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign-escrow",
//           { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
//         ],
//       });
//       // Could also invalidate creator payment queries if you have those
//       toast.success("Base payment processed successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to process base payment: ${error.message}`);
//     },
//   });
// }

// // Pay bonus to creator
// export function usePayBonus() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "pay-bonus", { cluster }],
//     mutationFn: async ({
//       campaignPDA,
//       campaignEscrowPDA,
//       creatorPaymentPDA,
//       twitterAccountPDA,
//       escrowTokenAccount,
//       creatorTokenAccount,
//       creatorWallet,
//       usdcMint,
//       bonusAmount,
//     }: {
//       campaignPDA: PublicKey;
//       campaignEscrowPDA: PublicKey;
//       creatorPaymentPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       escrowTokenAccount: PublicKey;
//       creatorTokenAccount: PublicKey;
//       creatorWallet: PublicKey;
//       usdcMint: PublicKey;
//       bonusAmount: number;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Pay bonus
//         const signature = await program.methods
//           .payBonus(new BN(bonusAmount))
//           .accountsPartial({
//             campaign: campaignPDA,
//             campaignEscrow: campaignEscrowPDA,
//             creatorPayment: creatorPaymentPDA,
//             twitterAccount: twitterAccountPDA,
//             escrowTokenAccount: escrowTokenAccount,
//             creatorTokenAccount: creatorTokenAccount,
//             creatorWallet: creatorWallet,
//             authority: wallet,
//             usdcMint: usdcMint,
//             tokenProgram: TOKEN_PROGRAM_ID,
//             systemProgram: SystemProgram.programId,
//           })
//           .rpc();

//         return {
//           signature,
//           campaignPDA,
//           campaignEscrowPDA,
//           creatorPaymentPDA,
//         };
//       } catch (error) {
//         console.error("Failed to pay bonus:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign-escrow",
//           { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
//         ],
//       });
//       toast.success("Bonus payment processed successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to process bonus payment: ${error.message}`);
//     },
//   });
// }

// // Reclaim remaining funds
// export function useReclaimRemainingFunds() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "reclaim-remaining-funds", { cluster }],
//     mutationFn: async ({
//       campaignPDA,
//       campaignEscrowPDA,
//       twitterAccountPDA,
//       escrowTokenAccount,
//       brandTokenAccount,
//       usdcMint,
//     }: {
//       campaignPDA: PublicKey;
//       campaignEscrowPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       escrowTokenAccount: PublicKey;
//       brandTokenAccount: PublicKey;
//       usdcMint: PublicKey;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Reclaim remaining funds
//         const signature = await program.methods
//           .reclaimRemainingFunds()
//           .accountsPartial({
//             campaign: campaignPDA,
//             campaignEscrow: campaignEscrowPDA,
//             twitterAccount: twitterAccountPDA,
//             escrowTokenAccount: escrowTokenAccount,
//             brandTokenAccount: brandTokenAccount,
//             brandWallet: wallet,
//             usdcMint: usdcMint,
//             tokenProgram: TOKEN_PROGRAM_ID,
//             systemProgram: SystemProgram.programId,
//           })
//           .rpc();

//         return {
//           signature,
//           campaignPDA,
//           campaignEscrowPDA,
//         };
//       } catch (error) {
//         console.error("Failed to reclaim remaining funds:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign-escrow",
//           { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
//         ],
//       });
//       toast.success("Remaining funds reclaimed successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to reclaim remaining funds: ${error.message}`);
//     },
//   });
// }

// // File dispute
// export function useFileBrandDispute() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "file-brand-dispute", { cluster }],
//     mutationFn: async ({
//       disputePDA,
//       campaignPDA,
//       creatorPaymentPDA,
//       twitterAccountPDA,
//       disputeId,
//       evidenceHash,
//     }: {
//       disputePDA: PublicKey;
//       campaignPDA: PublicKey;
//       creatorPaymentPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       disputeId: string;
//       evidenceHash: number[];
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // File brand dispute
//         const signature = await program.methods
//           .fileBrandDispute(disputeId, evidenceHash)
//           .accountsPartial({
//             dispute: disputePDA,
//             campaign: campaignPDA,
//             creatorPayment: creatorPaymentPDA,
//             twitterAccount: twitterAccountPDA,
//             brandWallet: wallet,
//             systemProgram: SystemProgram.programId,
//           })
//           .rpc();

//         return {
//           signature,
//           disputePDA,
//           campaignPDA,
//           creatorPaymentPDA,
//         };
//       } catch (error) {
//         console.error("Failed to file brand dispute:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       toast.success("Dispute filed successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to file dispute: ${error.message}`);
//     },
//   });
// }

// // File creator dispute
// export function useFileCreatorDispute() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "file-creator-dispute", { cluster }],
//     mutationFn: async ({
//       disputePDA,
//       campaignPDA,
//       creatorPaymentPDA,
//       twitterAccountPDA,
//       brandWallet,
//       disputeId,
//       evidenceHash,
//     }: {
//       disputePDA: PublicKey;
//       campaignPDA: PublicKey;
//       creatorPaymentPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       brandWallet: PublicKey;
//       disputeId: string;
//       evidenceHash: number[];
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // File creator dispute
//         const signature = await program.methods
//           .fileCreatorDispute(disputeId, evidenceHash)
//           .accountsPartial({
//             dispute: disputePDA,
//             campaign: campaignPDA,
//             creatorPayment: creatorPaymentPDA,
//             twitterAccount: twitterAccountPDA,
//             creatorWallet: wallet,
//             brandWallet: brandWallet,
//             systemProgram: SystemProgram.programId,
//           })
//           .rpc();

//         return {
//           signature,
//           disputePDA,
//           campaignPDA,
//           creatorPaymentPDA,
//         };
//       } catch (error) {
//         console.error("Failed to file creator dispute:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       toast.success("Dispute filed successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to file dispute: ${error.message}`);
//     },
//   });
// }

// // Respond to dispute
// export function useRespondToDispute() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "respond-to-dispute", { cluster }],
//     mutationFn: async ({
//       disputePDA,
//       twitterAccountPDA,
//       responseHash,
//     }: {
//       disputePDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       responseHash: number[];
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Respond to dispute
//         const signature = await program.methods
//           .respondToDispute(responseHash)
//           .accountsPartial({
//             dispute: disputePDA,
//             twitterAccount: twitterAccountPDA,
//             responder: wallet,
//           })
//           .rpc();

//         return {
//           signature,
//           disputePDA,
//         };
//       } catch (error) {
//         console.error("Failed to respond to dispute:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       toast.success("Response to dispute submitted successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to respond to dispute: ${error.message}`);
//     },
//   });
// }

// // Resolve dispute
// export function useResolveDispute() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//   const transactionToast = useTransactionToast();
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["helm", "resolve-dispute", { cluster }],
//     mutationFn: async ({
//       disputePDA,
//       campaignPDA,
//       creatorPaymentPDA,
//       twitterAccountPDA,
//       campaignEscrowPDA,
//       escrowTokenAccount,
//       recipientTokenAccount,
//       usdcMint,
//       brandWallet,
//       resolution,
//       refundAmount,
//     }: {
//       disputePDA: PublicKey;
//       campaignPDA: PublicKey;
//       creatorPaymentPDA: PublicKey;
//       twitterAccountPDA: PublicKey;
//       campaignEscrowPDA: PublicKey;
//       escrowTokenAccount: PublicKey;
//       recipientTokenAccount: PublicKey;
//       usdcMint: PublicKey;
//       brandWallet: PublicKey;
//       resolution: { resolvedBrandFavor: {} } | { resolvedCreatorFavor: {} };
//       refundAmount: number;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // Resolve dispute
//         const signature = await program.methods
//           .resolveDispute(resolution, new BN(refundAmount))
//           .accountsPartial({
//             dispute: disputePDA,
//             campaign: campaignPDA,
//             creatorPayment: creatorPaymentPDA,
//             twitterAccount: twitterAccountPDA,
//             campaignEscrow: campaignEscrowPDA,
//             escrowTokenAccount: escrowTokenAccount,
//             recipientTokenAccount: recipientTokenAccount,
//             usdcMint: usdcMint,
//             authority: wallet,
//             brandWallet: brandWallet,
//             tokenProgram: TOKEN_PROGRAM_ID,
//             systemProgram: SystemProgram.programId,
//           })
//           .rpc();

//         return {
//           signature,
//           disputePDA,
//           campaignPDA,
//           campaignEscrowPDA,
//         };
//       } catch (error) {
//         console.error("Failed to resolve dispute:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result) => {
//       // transactionToast(result.signature);
//       // Invalidate campaign escrow query
//       queryClient.invalidateQueries({
//         queryKey: [
//           "helm",
//           "campaign-escrow",
//           { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
//         ],
//       });
//       toast.success("Dispute resolved successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to resolve dispute: ${error.message}`);
//     },
//   });
// }

// // // // // //

// // Fetch user's campaigns
// export function useMyCampaigns() {
//   return useQuery({
//     queryKey: ["campaigns", "my"],
//     queryFn: async () => {
//       const response = await fetch("/api/campaigns");
//       if (!response.ok) {
//         throw new Error("Failed to fetch campaigns");
//       }
//       const data = await response.json();
//       return data as Campaign[];
//     },
//   });
// }

// // Fetch available campaigns
// export function useAvailableCampaigns(filters?: {
//   minPayment?: number;
//   categories?: string[];
//   contentTypes?: string[];
//   audienceType?: string;
// }) {
//   return useQuery({
//     queryKey: ["campaigns", "available", filters],
//     queryFn: async () => {
//       // Build query params
//       const params = new URLSearchParams();
//       params.append("type", "available");

//       if (filters?.minPayment) {
//         params.append("minPayment", filters.minPayment.toString());
//       }

//       if (filters?.categories && filters.categories.length > 0) {
//         params.append("categories", filters.categories.join(","));
//       }

//       if (filters?.contentTypes && filters.contentTypes.length > 0) {
//         params.append("contentTypes", filters.contentTypes.join(","));
//       }

//       if (filters?.audienceType) {
//         params.append("audienceType", filters.audienceType);
//       }

//       const response = await fetch(`/api/campaigns?${params.toString()}`);
//       if (!response.ok) {
//         throw new Error("Failed to fetch available campaigns");
//       }
//       const data = await response.json();
//       return data as Campaign[];
//     },
//   });
// }

// // Apply to a campaign
// export function useApplyToCampaign() {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: async ({
//       campaignId,
//       pitch,
//       mediaLinks,
//       engagementStats,
//     }: {
//       campaignId: string;
//       pitch?: string;
//       mediaLinks?: string[];
//       engagementStats?: any;
//     }) => {
//       const response = await fetch(
//         `/api/campaigns/${campaignId}/applications`,
//         {
//           method: "POST",
//           headers: {
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({
//             pitch,
//             mediaLinks,
//             engagementStats,
//           }),
//         }
//       );

//       if (!response.ok) {
//         const errorData = await response.json();
//         throw new Error(errorData.error || "Failed to apply to campaign");
//       }

//       return await response.json();
//     },
//     onSuccess: (data, variables) => {
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({
//         queryKey: ["campaigns", variables.campaignId],
//       });
//       queryClient.invalidateQueries({ queryKey: ["applications"] });
//     },
//   });
// }

// // Get campaign applications
// export function useCampaignApplications(campaignId: string) {
//   return useQuery({
//     queryKey: ["applications", campaignId],
//     queryFn: async () => {
//       if (!campaignId) return [];

//       const response = await fetch(`/api/campaigns/${campaignId}/applications`);
//       if (!response.ok) {
//         throw new Error("Failed to fetch applications");
//       }

//       return await response.json();
//     },
//     enabled: !!campaignId,
//   });
// }

// // Review a campaign application
// export function useReviewApplication() {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: async ({
//       applicationId,
//       status,
//       agreedBaseFee,
//     }: {
//       applicationId: string;
//       status: "approved" | "rejected";
//       agreedBaseFee?: number;
//     }) => {
//       const response = await fetch(
//         `/api/campaigns/applications/${applicationId}`,
//         {
//           method: "PATCH",
//           headers: {
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({
//             status,
//             agreedBaseFee,
//           }),
//         }
//       );

//       if (!response.ok) {
//         const errorData = await response.json();
//         throw new Error(errorData.error || "Failed to review application");
//       }

//       return await response.json();
//     },
//     onSuccess: () => {
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({ queryKey: ["applications"] });
//       queryClient.invalidateQueries({ queryKey: ["campaigns"] });
//     },
//   });
// }

// // Submit content for a campaign
// export function useSubmitContent() {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: async ({
//       campaignId,
//       type,
//       content,
//       mediaMetadata,
//     }: {
//       campaignId: string;
//       type: string;
//       content?: any;
//       mediaMetadata?: any;
//     }) => {
//       const response = await fetch(`/api/campaigns/${campaignId}/content`, {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//           type,
//           content,
//           mediaMetadata,
//         }),
//       });

//       if (!response.ok) {
//         const errorData = await response.json();
//         throw new Error(errorData.error || "Failed to submit content");
//       }

//       return await response.json();
//     },
//     onSuccess: (data, variables) => {
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({
//         queryKey: ["content", variables.campaignId],
//       });
//     },
//   });
// }

// // Get campaign content
// export function useCampaignContent(
//   campaignId: string,
//   filters?: {
//     status?: string;
//     creatorId?: string;
//   }
// ) {
//   return useQuery({
//     queryKey: ["content", campaignId, filters],
//     queryFn: async () => {
//       if (!campaignId) return [];

//       // Build query params
//       const params = new URLSearchParams();

//       if (filters?.status) {
//         params.append("status", filters.status);
//       }

//       if (filters?.creatorId) {
//         params.append("creatorId", filters.creatorId);
//       }

//       const response = await fetch(
//         `/api/campaigns/${campaignId}/content?${params.toString()}`
//       );
//       if (!response.ok) {
//         throw new Error("Failed to fetch content");
//       }

//       return await response.json();
//     },
//     enabled: !!campaignId,
//   });
// }

// // Update content status
// export function useUpdateContentStatus() {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: async ({
//       contentId,
//       status,
//       metadata,
//     }: {
//       contentId: string;
//       status: "approved" | "rejected" | "published" | "draft";
//       metadata?: {
//         tweetIds?: string[];
//         transactionHash?: string;
//         engagementMetrics?: any;
//         paymentAmount?: number;
//         paymentTxHash?: string;
//       };
//     }) => {
//       const response = await fetch(`/api/campaigns/content/${contentId}`, {
//         method: "PATCH",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//           status,
//           ...metadata,
//         }),
//       });

//       if (!response.ok) {
//         const errorData = await response.json();
//         throw new Error(errorData.error || "Failed to update content status");
//       }

//       return await response.json();
//     },
//     onSuccess: () => {
//       // Invalidate relevant queries
//       queryClient.invalidateQueries({ queryKey: ["content"] });
//     },
//   });
// }
