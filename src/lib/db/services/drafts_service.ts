import { PrismaClient, DraftStatus } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

export interface CreateDraftInput {
  socialAccountId: string;
  provider: string;
  content: any; // JSON content
  status?: DraftStatus;
  slotId?: string;
  tags?: string[];
  campaignId?: string;
  teamId?: string;
  scheduledFor?: string;
  requiresApproval?: boolean;
  checklist?: any; // JSON checklist array
  metadata?: any; // Additional metadata
}

export class PrismaDraftsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async createDraft(input: CreateDraftInput) {
    const draftId = uuidv4();

    const draft = await this.prisma.drafts.create({
      data: {
        id: draftId,
        socialAccountId: input.socialAccountId,
        provider: input.provider,
        content: input.content,
        status: input.status || "draft",
        slotId: input.slotId,
        tags: input.tags,
        campaignId: input.campaignId,
        teamId: input.teamId,
        scheduledFor: input.scheduledFor
          ? new Date(input.scheduledFor)
          : undefined,
        requiresApproval: input.requiresApproval,
        checklist: input.checklist,
        metadata: input.metadata,
      },
    });

    return draft;
  }
}

export function createDraftsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaDraftsService(client);
}
