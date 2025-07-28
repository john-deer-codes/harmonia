import { NextRequest } from "next/server";
import { createEngagementMetricsService } from "@/lib/db/services/engagement_metrics_service";

const allowedScopes = ["all", "campaign", "auctions"] as const;
type ScopeType = (typeof allowedScopes)[number];

// Only allow orderBy fields that are valid for engagement_metrics
const allowedOrderBy = ["createdAt", "updatedAt"] as const;
type OrderByType = (typeof allowedOrderBy)[number];

const allowedOrderDirection = ["asc", "desc"] as const;
type OrderDirectionType = (typeof allowedOrderDirection)[number];

export async function GET(req: NextRequest) {
  const service = createEngagementMetricsService();
  const url = new URL(req.url!);
  const params = url.searchParams;

  // Parse filters from query params
  let scopeParam = params.get("scope");
  const scope: ScopeType | undefined = allowedScopes.includes(
    scopeParam as ScopeType
  )
    ? (scopeParam as ScopeType)
    : undefined;

  const filters = {
    platform: params.get("platform") || undefined,
    socialAccount: params.get("socialAccount") || undefined,
    team: params.get("team") || undefined,
    scope,
    campaign: params.get("campaign") || undefined,
    slotId: params.get("slotId") || undefined,
    timeRange: params.get("timeRange") || undefined,
    grouping: params.get("grouping") || undefined,
  };

  // Pagination options
  const page = parseInt(params.get("page") || "1", 10);
  const limit = parseInt(params.get("limit") || "10", 10);

  // Validate orderBy
  const orderByParam = params.get("orderBy");
  const orderBy: OrderByType | undefined = allowedOrderBy.includes(
    orderByParam as OrderByType
  )
    ? (orderByParam as OrderByType)
    : undefined;

  // Validate orderDirection
  const orderDirectionParam = params.get("orderDirection");
  const orderDirection: OrderDirectionType | undefined =
    allowedOrderDirection.includes(orderDirectionParam as OrderDirectionType)
      ? (orderDirectionParam as OrderDirectionType)
      : undefined;

  try {
    const result = await service.getPaginatedEngagementMetrics(filters, {
      page,
      limit,
      orderBy,
      orderDirection,
    });
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal Server Error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
