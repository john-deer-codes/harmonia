// /lib/db/services/content_approval.ts
import { DraftStatus, PrismaClient } from "@prisma/client";
import { nanoid } from "nanoid";

export interface ContentApprovalCreateInput {
  socialAccountId: string;
  contentId: string;
  contentType: string;
  teamId: string;
  requiredApprovals: number;
  currentApprovals: number;
  status: DraftStatus;
  submittedAt: Date;
  blockchainId?: string;
  transactionSignature?: string;
  approvers?: string[];
  rejectionReason?: string;
  approvedAt?: Date;
  rejectedAt?: Date;
}

export class PrismaContentApprovalsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Create a new approval record
  async createApproval(approval: ContentApprovalCreateInput) {
    const id = nanoid();
    const createdApproval = await this.prisma.content_approvals.create({
      data: {
        id,
        socialAccountId: approval.socialAccountId,
        contentId: approval.contentId,
        contentType: approval.contentType,
        teamId: approval.teamId,
        requiredApprovals: approval.requiredApprovals,
        currentApprovals: approval.currentApprovals,
        status: approval.status,
        submittedAt: approval.submittedAt,
        blockchainId: approval.blockchainId,
        transactionSignature: approval.transactionSignature,
        approvers: approval.approvers
          ? JSON.stringify(approval.approvers)
          : "[]",
        rejectionReason: approval.rejectionReason,
        approvedAt: approval.approvedAt,
        rejectedAt: approval.rejectedAt,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    return {
      ...createdApproval,
      approvers:
        typeof createdApproval.approvers === "string"
          ? JSON.parse(createdApproval.approvers)
          : [],
    };
  }

  // Get approval by content ID
  async getApprovalByContentId(contentId: string) {
    const approval = await this.prisma.content_approvals.findFirst({
      where: { contentId },
      orderBy: { submittedAt: "desc" },
    });
    if (!approval) return null;
    return {
      ...approval,
      approvers:
        typeof approval.approvers === "string"
          ? JSON.parse(approval.approvers)
          : [],
    };
  }

  // Update approval status
  async updateApprovalStatus(
    id: string,
    status: DraftStatus,
    updates: Partial<ContentApprovalCreateInput> = {}
  ) {
    await this.prisma.content_approvals.update({
      where: { id },
      data: {
        status,
        currentApprovals: updates.currentApprovals,
        approvers: updates.approvers
          ? JSON.stringify(updates.approvers)
          : undefined,
        rejectionReason: updates.rejectionReason,
        transactionSignature: updates.transactionSignature,
        approvedAt: updates.approvedAt,
        rejectedAt: updates.rejectedAt,
        updatedAt: new Date(),
      },
    });
  }
}

// Helper function to create the service with a singleton-like approach
export function createContentApprovalsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaContentApprovalsService(client);
}
