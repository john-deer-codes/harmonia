import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { campaignService } from "@/lib/db/services";
import { CampaignStatus, CampaignType } from "@prisma/client";
import { CampaignFilters } from "@/lib/db/services/campaign_service";
import { PaginationOptions } from "@/lib/db/services/common";

// POST /api/campaigns - Create a new campaign
export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body
    const campaignData = await request.json();

    // Debug log
    console.log("Incoming campaignData:", campaignData);

    // Require teamId from client
    if (!campaignData.teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Parse and validate dates
    function parseDate(val: any) {
      if (!val) return undefined;
      if (typeof val === "number") return new Date(val);
      if (typeof val === "string" && !isNaN(Number(val)))
        return new Date(Number(val));
      if (typeof val === "string") {
        const d = new Date(val);
        if (!isNaN(d.getTime())) return d;
      }
      return undefined;
    }
    const startDate = parseDate(campaignData.startDate);
    const endDate = parseDate(campaignData.endDate);
    const applicationStartDate = parseDate(campaignData.applicationStartDate);
    const applicationEndDate = parseDate(campaignData.applicationEndDate);
    if (
      !startDate ||
      !endDate ||
      !applicationStartDate ||
      !applicationEndDate
    ) {
      return NextResponse.json(
        { error: "Invalid or missing date fields" },
        { status: 400 }
      );
    }

    // Prizes as JSON (do not stringify)
    let prizes = campaignData.prizes;
    // If engagementMetrics is present, move it into prizes
    if (campaignData.engagementMetrics) {
      if (!prizes || typeof prizes !== "object") prizes = {};
      prizes.engagementMetrics = campaignData.engagementMetrics;
      // Remove from top-level
      delete campaignData.engagementMetrics;
    }
    // restrictContentTypes as array
    const restrictContentTypes = campaignData.restrictContentTypes
      ? Array.isArray(campaignData.allowedContentTypes)
        ? campaignData.allowedContentTypes
        : []
      : [];

    // Create campaign
    const campaignId = await campaignService.createCampaign({
      ownerId: campaignData.teamId, // Use teamId as ownerId
      campaignId: campaignData.campaignId,
      name: campaignData.name,
      description: campaignData.description,
      contentGuidelines: campaignData.contentGuidelines,
      budget: campaignData.budget,
      startDate: startDate.toISOString().split("T")[0],
      endDate: endDate.toISOString().split("T")[0],
      applicationStartDate: applicationStartDate.toISOString().split("T")[0],
      applicationEndDate: applicationEndDate.toISOString().split("T")[0],
      tags: campaignData.tags,
      campaignType: campaignData.campaignType,
      maxCreators: campaignData.maxCreators,
      maxSubmissions: campaignData.maxSubmissions,
      baseFee: campaignData.baseFee,
      enablePerformanceBonus: campaignData.enablePerformanceBonus,
      engagementMetrics: campaignData.engagementMetrics,
      minFollowers: campaignData.minFollowers,
      audienceType: campaignData.audienceType,
      preferredTimezone: campaignData.preferredTimezone,
      creatorCategories: campaignData.creatorCategories,
      verifiedOnly: campaignData.verifiedOnly,
      exclusivity: campaignData.exclusivity,
      exclusivityDays: campaignData.exclusivityDays,
      contentApproval: campaignData.contentApproval,
      maxRevisions: campaignData.maxRevisions,
      requireProof: campaignData.requireProof,
      restrictContentTypes,
      allowedContentTypes: (campaignData.restrictContentTypes as boolean)
        ? campaignData.allowedContentTypes
        : ["text", "image", "video", "link", "thread", "poll"],
      configHash: campaignData.configHash,
      blockchainCampaignId: campaignData.blockchainCampaignId,
      teamId: campaignData.teamId,
      prizes,
    });

    // Return the created campaign
    const campaign = await campaignService.getCampaignById(campaignId);
    return NextResponse.json(campaign);
  } catch (error: any) {
    console.error("Error in POST /api/campaigns:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// GET /api/campaigns - Get campaigns with filtering and pagination
export async function GET(request: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);

    // Build filters object
    const filters: CampaignFilters = {};

    // Team-based owner filters
    if (searchParams.get("ownerTeamId")) {
      filters.ownerTeamId = searchParams.get("ownerTeamId")!;
    }
    if (searchParams.get("teamId")) {
      filters.ownerTeamId = searchParams.get("teamId")!;
    }

    // Status filters
    if (searchParams.get("status")) {
      const statusParam = searchParams.get("status")!;
      // Handle multiple statuses separated by comma
      if (statusParam.includes(",")) {
        filters.status = statusParam.split(",") as CampaignStatus[];
      } else {
        filters.status = statusParam as CampaignStatus;
      }
    }

    if (searchParams.get("campaignType")) {
      const typeParam = searchParams.get("campaignType")!;
      // Handle multiple types separated by comma
      if (typeParam.includes(",")) {
        filters.campaignType = typeParam.split(",") as CampaignType[];
      } else {
        filters.campaignType = typeParam as CampaignType;
      }
    }

    // Date filters
    if (searchParams.get("activeOnly") === "true") {
      filters.activeOnly = true;
    }
    if (searchParams.get("startDateAfter")) {
      filters.startDateAfter = searchParams.get("startDateAfter")!;
    }
    if (searchParams.get("startDateBefore")) {
      filters.startDateBefore = searchParams.get("startDateBefore")!;
    }
    if (searchParams.get("endDateAfter")) {
      filters.endDateAfter = searchParams.get("endDateAfter")!;
    }
    if (searchParams.get("endDateBefore")) {
      filters.endDateBefore = searchParams.get("endDateBefore")!;
    }

    // Application date filters
    if (searchParams.get("applicationStartDateAfter")) {
      filters.applicationStartDateAfter = searchParams.get(
        "applicationStartDateAfter"
      )!;
    }
    if (searchParams.get("applicationStartDateBefore")) {
      filters.applicationStartDateBefore = searchParams.get(
        "applicationStartDateBefore"
      )!;
    }
    if (searchParams.get("applicationEndDateAfter")) {
      filters.applicationEndDateAfter = searchParams.get(
        "applicationEndDateAfter"
      )!;
    }
    if (searchParams.get("applicationEndDateBefore")) {
      filters.applicationEndDateBefore = searchParams.get(
        "applicationEndDateBefore"
      )!;
    }

    // Creator requirement filters
    if (searchParams.get("minFollowers")) {
      filters.minFollowers = parseInt(searchParams.get("minFollowers")!);
    }
    if (searchParams.get("maxMinFollowers")) {
      filters.maxMinFollowers = parseInt(searchParams.get("maxMinFollowers")!);
    }
    if (searchParams.get("verifiedOnly")) {
      filters.verifiedOnly = searchParams.get("verifiedOnly") === "true";
    }

    // Payment filters
    if (searchParams.get("minBaseFee")) {
      filters.minBaseFee = parseFloat(searchParams.get("minBaseFee")!);
    }
    if (searchParams.get("maxBaseFee")) {
      filters.maxBaseFee = parseFloat(searchParams.get("maxBaseFee")!);
    }
    if (searchParams.get("minBudget")) {
      filters.minBudget = parseFloat(searchParams.get("minBudget")!);
    }
    if (searchParams.get("maxBudget")) {
      filters.maxBudget = parseFloat(searchParams.get("maxBudget")!);
    }

    // Search filter
    if (searchParams.get("searchTerm")) {
      filters.searchTerm = searchParams.get("searchTerm")!;
    }

    if (searchParams.get("excludeApplied")) {
      filters.excludeApplied = searchParams.get("excludeApplied")!;
    }
    if (searchParams.get("excludeOwned")) {
      filters.excludeOwned = searchParams.get("excludeOwned")!;
    }

    if (searchParams.get("hasAvailableSlots") === "true") {
      filters.hasAvailableSlots = true;
    }

    // Build pagination options
    const pagination: PaginationOptions = {};

    if (searchParams.get("page")) {
      pagination.page = parseInt(searchParams.get("page")!);
    }
    if (searchParams.get("limit")) {
      pagination.limit = parseInt(searchParams.get("limit")!);
    }
    if (searchParams.get("orderBy")) {
      pagination.orderBy = searchParams.get("orderBy") as any;
    }
    if (searchParams.get("orderDirection")) {
      pagination.orderDirection = searchParams.get("orderDirection") as
        | "asc"
        | "desc";
    }

    // Get campaigns with filters and pagination
    const result = await campaignService.getCampaigns(filters, pagination);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Error in GET /api/campaigns:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
