import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService } from "@/lib/db/services";
import { CampaignStatus, CampaignType } from "@prisma/client";
import {
  CampaignFilters,
  PaginationOptions,
} from "@/lib/db/services/campaign_service";

// POST /api/campaigns - Create a new campaign
export async function POST(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body
    const { campaignData } = await request.json();

    console.dir(campaignData, { depth: null });

    // return;

    // Create campaign
    const campaignId = await campaignService.createCampaign({
      ownerId: userData.userId,
      campaignId: campaignData.campaignId,
      name: campaignData.name,
      description: campaignData.description,
      contentGuidelines: campaignData.contentGuidelines,
      budget: campaignData.budget,
      startDate: campaignData.startDate,
      endDate: campaignData.endDate,
      applicationStartDate: campaignData.applicationStartDate,
      applicationEndDate: campaignData.applicationEndDate,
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
      restrictContentTypes: campaignData.restrictContentTypes,
      allowedContentTypes: (campaignData.restrictContentTypes as boolean)
        ? campaignData.allowedContentTypes
        : ["text", "image", "video", "link", "thread", "poll"],
      configHash: campaignData.configHash,
      blockchainCampaignId: campaignData.blockchainCampaignId,
      teamId: campaignData.teamId,
      prizes: campaignData.prizes,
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
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);

    // Build filters object
    const filters: CampaignFilters = {};

    // Owner filters
    if (searchParams.get("ownerId")) {
      filters.ownerId = searchParams.get("ownerId")!;
    }
    if (searchParams.get("teamId")) {
      filters.teamId = searchParams.get("teamId")!;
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
    if (searchParams.get("audienceType")) {
      filters.audienceType = searchParams.get("audienceType")!;
    }

    // Content filters
    if (searchParams.get("creatorCategories")) {
      filters.creatorCategories = searchParams
        .get("creatorCategories")!
        .split(",");
    }
    if (searchParams.get("allowedContentTypes")) {
      filters.allowedContentTypes = searchParams
        .get("allowedContentTypes")!
        .split(",");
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

    // Availability filters (for creators)
    if (searchParams.get("hasAvailableSlots") === "true") {
      filters.hasAvailableSlots = true;
    }
    if (searchParams.get("excludeApplied")) {
      filters.excludeApplied = searchParams.get("excludeApplied")!;
    }
    if (searchParams.get("excludeOwned")) {
      filters.excludeOwned = searchParams.get("excludeOwned")!;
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

    // console.dir(result, { depth: null });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Error in GET /api/campaigns:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
