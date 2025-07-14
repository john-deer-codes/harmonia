// src/app/api/content/route.ts

import { NextRequest, NextResponse } from "next/server";
import { contentService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { nanoid } from "nanoid";
import { DraftStatus } from "@prisma/client";
import { Content, ContentProvider } from "@/types/drafts";

export const dynamic = "force-dynamic";

type ContentType = "single" | "multi" | "all";
type OrderBy = "createdAt" | "updatedAt";
type OrderDirection = "asc" | "desc";

interface ContentFilters {
  socialAccountId?: string;
  socialAccountIds?: string[];
  teamId?: string;
  status?: DraftStatus[];
  slotId?: string;
  campaignId?: string;
  provider?: string;
  personalOnly?: boolean;
  campaignsOnly?: boolean;
  auctionsOnly?: boolean;
  campaignContentOnly?: boolean;
  auctionContentOnly?: boolean;
  viewerUserId: string;
  isTeamAdmin?: boolean;
  updatedSince?: Date;
  excludeSocialAccountId?: string[];
}

interface PaginationOptions {
  page: number;
  limit: number;
  orderBy: OrderBy;
  orderDirection: OrderDirection;
}

function parseStatus(status: string | null): DraftStatus[] | undefined {
  if (!status) return undefined;
  return status.split(",") as DraftStatus[];
}

function parsePaginationOptions(
  searchParams: URLSearchParams
): PaginationOptions {
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit")) || 10)
  );
  const orderBy = (searchParams.get("orderBy") as OrderBy) || "updatedAt";
  const orderDirection =
    (searchParams.get("orderDirection") as OrderDirection) || "desc";

  return {
    page,
    limit,
    orderBy,
    orderDirection,
  };
}

async function buildContentFilters(
  searchParams: URLSearchParams,
  session: { user: { id: string } }
): Promise<ContentFilters> {
  const teamId = searchParams.get("teamId");
  const isPersonal = teamId === "personal";
  const scope = searchParams.get("scope");
  const provider = searchParams.get("provider") || undefined;
  const socialAccountId = searchParams.get("socialAccountId") || undefined;
  const updatedSince = searchParams.get("updatedSince")
    ? new Date(searchParams.get("updatedSince")!)
    : undefined;
  const excludeSocialAccountIdRaw = searchParams.get("excludeSocialAccountId");
  const excludeSocialAccountId = excludeSocialAccountIdRaw
    ? [excludeSocialAccountIdRaw]
    : undefined;

  // Check if user is team admin if teamId is provided
  let isTeamAdmin = false;
  if (teamId && teamId !== "personal") {
    // Find user's social accounts that are members of this team
    const userSocialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId: session.user.id,
        isActive: true,
      },
      select: { id: true },
    });

    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId,
        socialAccountId: { in: userSocialAccounts.map((acc) => acc.id) },
        role: { in: ["admin", "owner"] },
      },
    });

    isTeamAdmin = !!teamMembership;
  }

  return {
    socialAccountId,
    teamId: isPersonal ? undefined : teamId || undefined,
    status: parseStatus(searchParams.get("status")),
    slotId: searchParams.get("slotId") || undefined,
    campaignId: searchParams.get("campaignId") || undefined,
    provider,
    personalOnly: isPersonal,
    campaignsOnly: scope === "campaigns",
    auctionsOnly: scope === "auctions",
    campaignContentOnly: scope === "campaign-content",
    auctionContentOnly: scope === "auction-content",
    viewerUserId: session.user.id,
    isTeamAdmin,
    updatedSince,
    excludeSocialAccountId,
  };
}

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const filters = await buildContentFilters(searchParams, session);
    const options = parsePaginationOptions(searchParams);
    const contentType = (searchParams.get("type") || "all") as ContentType;

    const result = await contentService.getPaginatedContent(filters, options);

    // Apply content type filtering if needed
    // Dynamically filter by the provider associated with the content's author
    if (contentType === "single" || contentType === "multi") {
      result.data = result.data.filter((item) => {
        const provider = item.author?.socialAccount.provider as
          | keyof typeof item.posts
          | undefined;
        if (!provider || !Array.isArray(item.posts[provider])) return false;
        const postCount = item.posts[provider]?.length ?? 0;
        return contentType === "single" ? postCount === 1 : postCount > 1;
      });
    }

    // Transform the data to match the expected frontend format
    const transformedData = result.data.map((content) => {
      return {
        thread: {
          id: content.id,
          posts: {
            // Fix: Respect ContentProvider types, avoid string index error
            ...(() => {
              const provider = content.author?.socialAccount.provider as
                | keyof typeof content.posts
                | undefined;
              if (
                provider &&
                Object.prototype.hasOwnProperty.call(content.posts, provider) &&
                Array.isArray(content.posts[provider])
              ) {
                return {
                  [provider]: (
                    content.posts[provider] as NonNullable<
                      (typeof content.posts)[typeof provider]
                    >
                  ).map((post, index) => ({
                    id: post.id,
                    content: post.content,
                    media: post.media,
                    metadata: post.metadata,
                    position: index,
                  })),
                };
              }
              return {};
            })(),
          },
          createdAt: content.createdAt.toISOString(),
          updatedAt: content.updatedAt.toISOString(),
          status: content.status,
          tags: content.tags || [],
          checklist: content.checklist,
          groupId: content.groupId,
          teamSlotId: content.teamSlotId,
          socialAccountId: content.socialAccountId,
          requiresApproval: content.requiresApproval,
          teamId: content.teamId,
          slotId: content.slotId,
          campaignId: content.campaignId,
          metadata: content.metadata,
          scheduledFor: content.scheduledFor,
        },
        author: content.author
          ? {
              displayName:
                content.author.socialAccount.displayName ||
                content.author.socialAccount.username ||
                "Unknown",
              handle:
                content.author.socialAccount.username ||
                content.author.socialAccount.displayName ||
                "unknown",
              profileImageUrl: content.author.socialAccount.profileImageUrl,
              provider: content.author.socialAccount.provider,
            }
          : undefined,
      };
    });

    // console.dir(
    //   {
    //     data: transformedData,
    //     pagination: result.pagination,
    //   },
    //   { depth: null }
    // );

    return NextResponse.json({
      data: transformedData,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Error fetching content:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      id,
      socialAccountId,
      provider,
      posts,
      status = "draft",
      slotId,
      teamSlotId,
      groupId,
      tags,
      campaignId,
      teamId,
      scheduledFor,
      requiresApproval = false,
      checklist,
      metadata,
    } = body;

    // console.log({
    //   id,
    //   socialAccountId,
    //   provider,
    //   posts,
    //   status,
    //   slotId,
    //   tags,
    //   campaignId,
    //   teamId,
    //   scheduledFor,
    //   requiresApproval,
    //   checklist,
    //   metadata,
    // });

    // Validate required fields
    if (!socialAccountId || !provider || !posts || !Array.isArray(posts)) {
      return NextResponse.json(
        { error: "socialAccountId, provider, and posts array are required" },
        { status: 400 }
      );
    }

    // Validate posts structure - allow empty content for drafts
    for (const post of posts) {
      // For non-draft content, require content to be non-empty
      if (status !== "draft" && (!post.content || post.content.trim() === "")) {
        return NextResponse.json(
          { error: "Each post must have content for non-draft status" },
          { status: 400 }
        );
      }
      // For drafts, just ensure the content property exists (can be empty)
      if (post.content === undefined || post.content === null) {
        return NextResponse.json(
          { error: "Each post must have a content property" },
          { status: 400 }
        );
      }
    }

    console.log("socialAccountId", socialAccountId);
    console.log("session.user.id", session.user.id);

    // Verify the social account belongs to the current user
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId: session.user.id,
        isActive: true,
      },
    });

    if (!socialAccount) {
      console.log("Social account not found or access denied");
      return NextResponse.json(
        { error: "Social account not found or access denied" },
        { status: 403 }
      );
    }

    // If teamId is provided, verify user has access to that team
    if (teamId) {
      const teamMembership = await prismaDb.team_members.findFirst({
        where: {
          teamId,
          socialAccountId,
        },
      });

      if (!teamMembership) {
        console.log("You don't have access to this team");
        return NextResponse.json(
          { error: "You don't have access to this team" },
          { status: 403 }
        );
      }
    }

    // Adapt posts to the new ContentProvider structure from @drafts.ts
    // Group posts by provider (e.g., twitter, tiktok, etc.)
    const postsWithIds = posts.map((post: any) => ({
      ...post,
      id: post.id || nanoid(),
    }));

    // Build ContentProvider object with correct typing
    const contentProvider: ContentProvider = {};

    postsWithIds.forEach((post: any) => {
      const provider = post.provider as keyof ContentProvider | undefined;
      if (!provider) return; // skip if no provider
      if (!Object.prototype.hasOwnProperty.call(contentProvider, provider)) {
        (contentProvider as any)[provider] = [];
      }
      // Remove provider property from post for ContentPost type
      const { provider: _provider, ...rest } = post;
      (contentProvider as any)[provider].push(rest);
    });

    const content: Content = {
      id: id || nanoid(),
      socialAccountId,
      posts: contentProvider,
      status: status as DraftStatus,
      slotId: slotId || undefined,
      teamSlotId: teamSlotId || undefined,
      groupId: groupId || undefined,
      tags: tags || [],
      campaignId: campaignId || undefined,
      teamId: teamId || undefined,
      scheduledFor: scheduledFor ? new Date(scheduledFor) : undefined,
      requiresApproval,
      checklist,
      metadata,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await contentService.saveContent(content);

    // Fetch the saved content with author information
    const savedContent = await contentService.getContent(
      content.id,
      session.user.id
    );

    return NextResponse.json(savedContent, { status: 201 });
  } catch (error) {
    console.error("Error creating content:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
