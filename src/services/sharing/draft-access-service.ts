import { TeamRole } from "@prisma/client";
import { prismaDb } from "@/lib/db/prisma_service";

export interface AccessContext {
  userId: string;
  socialAccountId: string;
  teamMemberships: Array<{
    teamId: string;
    role: TeamRole;
    permissions: {
      canViewContent: boolean;
      canApproveContent: boolean;
      canEditContent: boolean;
    };
  }>;
  ipAddress?: string;
  userAgent?: string;
}

export interface ShareConfig {
  shareType: "personal" | "team" | "external" | "campaign" | "auction";
  accessLevel: "view" | "comment" | "edit" | "approve";

  // Privacy controls
  requiresAuth: boolean;
  allowAnonymousComments: boolean;
  sessionTimeout?: number; // minutes
  maxViews?: number;

  // Team-specific settings
  teamRestrictions?: {
    teamId: string;
    requiredRole?: TeamRole;
    specificMembers?: string[]; // If restricted to specific team members
    departmentRestrictions?: string[]; // Future: department-based access
  };

  // Audit and security
  trackViews: boolean;
  logAccess: boolean;
  preventScreenshots: boolean;
  watermark?: {
    enabled: boolean;
    text: string;
    opacity: number;
  };
}

export class DraftAccessService {
  /**
   * Check if a user can access a shared draft
   */
  async canAccessDraft(
    accessToken: string,
    context: AccessContext
  ): Promise<{
    allowed: boolean;
    permissions: {
      canView: boolean;
      canComment: boolean;
      canEdit: boolean;
      canApprove: boolean;
    };
    restrictions: {
      sessionTimeout?: number;
      viewsRemaining?: number;
      watermark?: boolean;
    };
    reason?: string;
  }> {
    // 1. Get the shared draft configuration
    const sharedDraft = await this.getSharedDraftConfig(accessToken);
    if (!sharedDraft) {
      return {
        allowed: false,
        permissions: {
          canView: false,
          canComment: false,
          canEdit: false,
          canApprove: false,
        },
        restrictions: {},
        reason: "Draft not found or expired",
      };
    }

    // 2. Check basic authentication requirements
    if (sharedDraft.requiresAuth && !context.userId) {
      return {
        allowed: false,
        permissions: {
          canView: false,
          canComment: false,
          canEdit: false,
          canApprove: false,
        },
        restrictions: {},
        reason: "Authentication required",
      };
    }

    // 3. Resolve permissions based on share type
    const permissions = await this.resolvePermissions(sharedDraft, context);

    // 4. Check usage limits
    const usageLimits = await this.checkUsageLimits(accessToken, context);

    // 5. Apply additional restrictions
    const restrictions = this.applyRestrictions(sharedDraft, context);

    return {
      allowed: permissions.canView,
      permissions,
      restrictions: {
        ...restrictions,
        viewsRemaining: usageLimits.viewsRemaining,
      },
    };
  }

  /**
   * Resolve user permissions based on context and share configuration
   */
  private async resolvePermissions(sharedDraft: any, context: AccessContext) {
    // Base permissions - start with none
    let permissions = {
      canView: false,
      canComment: false,
      canEdit: false,
      canApprove: false,
    };

    switch (sharedDraft.shareType) {
      case "personal":
        // Personal shares: Creator or specifically granted users only
        if (context.userId === sharedDraft.creatorId) {
          permissions = {
            canView: true,
            canComment: true,
            canEdit: true,
            canApprove: false,
          };
        }
        break;

      case "team":
        // Team shares: Based on team membership and role
        const teamMembership = context.teamMemberships.find(
          (m) => m.teamId === sharedDraft.teamId
        );

        if (teamMembership) {
          // Check if user meets required role
          const hasRequiredRole = this.hasRequiredTeamRole(
            teamMembership.role,
            sharedDraft.requiredRole
          );

          if (hasRequiredRole) {
            permissions.canView = true;
            permissions.canComment = sharedDraft.accessLevel !== "view";
            permissions.canEdit = ["edit", "approve"].includes(
              sharedDraft.accessLevel
            );
            permissions.canApprove =
              sharedDraft.accessLevel === "approve" &&
              teamMembership.permissions.canApproveContent;
          }
        }
        break;

      case "external":
        // External shares: Time-limited, minimal permissions
        permissions.canView = true;
        permissions.canComment = sharedDraft.allowAnonymousComments;
        break;

      case "campaign":
      case "auction":
        // Campaign/Auction shares: Stakeholder-based access
        permissions = await this.resolveCampaignAuctionPermissions(
          sharedDraft,
          context
        );
        break;
    }

    return permissions;
  }

  /**
   * Check team role hierarchy
   */
  private hasRequiredTeamRole(
    userRole: TeamRole,
    requiredRole?: TeamRole
  ): boolean {
    if (!requiredRole) return true;

    const roleHierarchy = {
      [TeamRole.owner]: 7,
      [TeamRole.manager]: 6,
      [TeamRole.admin]: 5,
      [TeamRole.editor]: 4,
      [TeamRole.reviewer]: 3,
      [TeamRole.creator]: 2,
      [TeamRole.viewer]: 1,
    };

    return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
  }

  /**
   * Apply additional security restrictions
   */
  private applyRestrictions(config: any, context: AccessContext) {
    const restrictions: any = {};

    if (config.sessionTimeout) {
      restrictions.sessionTimeout = config.sessionTimeout;
    }

    if (config.watermark?.enabled) {
      restrictions.watermark = true;
    }

    return restrictions;
  }

  /**
   * Check usage limits and quotas
   */
  private async checkUsageLimits(accessToken: string, context: AccessContext) {
    // Implement view count tracking, rate limiting, etc.
    return { viewsRemaining: null };
  }

  /**
   * Create a secure share link with specific permissions
   */
  async createSecureShare(
    draftId: string,
    creatorId: string,
    config: ShareConfig
  ): Promise<{ accessToken: string; shareUrl: string; id: string }> {
    const accessToken = this.generateSecureToken(draftId, creatorId, config);
    const shareUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/shared/${accessToken}`;

    // Check if a share already exists for this accessToken
    const existingShare = await prismaDb.shared_drafts.findUnique({
      where: { accessToken },
    });
    if (existingShare) {
      // Update status to 'active' if it already exists
      await prismaDb.shared_drafts.update({
        where: { accessToken },
        data: { status: "active" },
      });
      return { accessToken, shareUrl, id: existingShare.id };
    }

    // Store the share configuration
    const newShare = await this.storeShareConfig(accessToken, {
      draftId,
      socialAccountId: creatorId,
      ...config,
    });

    return { accessToken, shareUrl, id: newShare.id };
  }

  /**
   * Encodes share configuration into a secure token (e.g., JWT)
   */
  private generateSecureToken(
    draftId: string,
    creatorId: string,
    config: ShareConfig
  ): string {
    // For simplicity, using a basic hash. In production, use JWT.
    const crypto = require("crypto");
    const payload = JSON.stringify({ draftId, creatorId, ...config });
    return crypto.createHash("sha256").update(payload).digest("hex");
  }

  /**
   * Retrieves share configuration from the database
   */
  private async getSharedDraftConfig(accessToken: string) {
    const draft = await prismaDb.shared_drafts.findUnique({
      where: { accessToken },
    });

    // console.log("draft config", draft);
    if (!draft) return null;
    // Return config with team restriction fields directly
    return {
      ...draft,
      teamId: draft.restrictedToTeamId,
      requiredRole: draft.requiredTeamRole,
      allowedMemberIds: draft.allowedMemberIds,
    };
  }

  /**
   * Stores share configuration in the database
   */
  private async storeShareConfig(accessToken: string, shareData: any) {
    const {
      draftId,
      socialAccountId,
      shareType,
      accessLevel,
      requiresAuth,
      allowAnonymousComments,
      sessionTimeout,
      maxViews,
      teamRestrictions,
    } = shareData;

    const expiresAt = sessionTimeout
      ? new Date(Date.now() + sessionTimeout * 60000)
      : null;

    return prismaDb.shared_drafts.create({
      data: {
        draftId,
        socialAccountId,
        accessToken,
        shareType,
        accessLevel,
        requiresAuth,
        allowAnonymousComments,
        maxViews,
        expiresAt,
        status: "active",
        trackViews: shareData.trackViews || true,
        logAccess: shareData.logAccess || false,
        preventScreenshots: shareData.preventScreenshots || false,
        watermarkEnabled: shareData.watermark?.enabled || false,
        restrictedToTeamId: teamRestrictions?.teamId,
        requiredTeamRole: teamRestrictions?.requiredRole,
        allowedMemberIds: teamRestrictions?.allowedMemberIds,
        creatorTeamId: shareData.creatorTeamId,
        winnerTeamId: shareData.winnerTeamId,
      },
    });
  }

  private async resolveCampaignAuctionPermissions(
    sharedDraft: any,
    context: AccessContext
  ) {
    // console.log("sharedDraft", sharedDraft);
    // console.log("context", context);
    // Assume sharedDraft has creatorTeamId and winnerTeamId fields
    const userTeamIds = context.teamMemberships.map((m) => m.teamId);
    const permissions = {
      canView: false,
      canComment: false,
      canEdit: false,
      canApprove: false,
    };

    if (
      userTeamIds.includes(sharedDraft.creatorTeamId) ||
      userTeamIds.includes(sharedDraft.winnerTeamId)
    ) {
      permissions.canView = true;
      permissions.canComment = sharedDraft.accessLevel !== "view";
      permissions.canEdit = ["edit", "approve"].includes(
        sharedDraft.accessLevel
      );

      // Only creator team can approve
      permissions.canApprove =
        (sharedDraft.accessLevel === "approve" &&
          userTeamIds.includes(sharedDraft.creatorTeamId) && // Only creator team
          context.teamMemberships.find(
            (m) => m.teamId === sharedDraft.creatorTeamId
          )?.permissions.canApproveContent) ||
        false;
    }
    return permissions;
  }
}

export default DraftAccessService;
