import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  try {
    const { draftId } = await params;

    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Get all social accounts for the user
    const user = await prismaDb.users.findUnique({
      where: { id: session.user.id },
      include: {
        socialAccounts: {
          where: { isActive: true },
          include: {
            team_memberships: true,
          },
        },
      },
    });

    if (!user || user.socialAccounts.length === 0) {
      return NextResponse.json(
        { error: "No active social accounts found" },
        { status: 403 }
      );
    }

    // Fetch the draft, its social account, and team (with owner)
    const draft = await prismaDb.drafts.findUnique({
      where: { id: draftId },
      include: {
        socialAccount: true,
        team: {
          include: {
            owner: true, // This is the team owner's social account
            members: true,
          },
        },
      },
    });

    if (!draft) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    // Check if user is the creator (owns the social account)
    const isCreator = user.socialAccounts.some(
      (acc: any) => acc.id === draft.socialAccountId
    );

    // Check if user is a team member (if teamId exists)
    let isTeamMember = false;
    if (draft.teamId && draft.team) {
      const userTeamIds = user.socialAccounts.flatMap((acc: any) =>
        acc.team_memberships.map((m: any) => m.teamId)
      );
      isTeamMember = draft.team.members.some((member: any) =>
        userTeamIds.includes(member.teamId)
      );
    }

    if (!isCreator && !isTeamMember) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Return draft content and author info
    let author;
    function isObject(val: unknown): val is Record<string, any> {
      return typeof val === "object" && val !== null && !Array.isArray(val);
    }
    if (draft.team && draft.team.owner) {
      const ownerMeta =
        isObject(draft.team.owner.metadata) &&
        !Array.isArray(draft.team.owner.metadata)
          ? draft.team.owner.metadata
          : {};
      author = {
        id: draft.team.owner.id,
        displayName: draft.team.owner.displayName,
        username: draft.team.owner.username,
        profileImageUrl: draft.team.owner.profileImageUrl,
        verified:
          typeof ownerMeta.verified === "boolean" ? ownerMeta.verified : false,
        verifiedType:
          typeof ownerMeta.verifiedType === "string"
            ? ownerMeta.verifiedType
            : null,
      };
    } else {
      const accMeta =
        isObject(draft.socialAccount.metadata) &&
        !Array.isArray(draft.socialAccount.metadata)
          ? draft.socialAccount.metadata
          : {};
      author = {
        id: draft.socialAccount.id,
        displayName: draft.socialAccount.displayName,
        username: draft.socialAccount.username,
        profileImageUrl: draft.socialAccount.profileImageUrl,
        verified:
          typeof accMeta.verified === "boolean" ? accMeta.verified : false,
        verifiedType:
          typeof accMeta.verifiedType === "string"
            ? accMeta.verifiedType
            : null,
      };
    }
    return NextResponse.json({
      draft: {
        id: draft.id,
        content: draft.content,
        status: draft.status,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
      },
      author,
    });
  } catch (error: any) {
    console.error("Preview API Error:", error);
    return NextResponse.json(
      {
        error: error.message || "Internal server error",
        details:
          process.env.NODE_ENV === "development" ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
