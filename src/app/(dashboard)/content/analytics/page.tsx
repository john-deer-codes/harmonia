"use client";

// Enhanced AnalyticsDashboard with loading states
import React, { useState, useEffect, useRef } from "react";
import { useUserAccount } from "@/components/editor/context/account";
import FilterBar from "./components/FilterBar";
import AnalyticsDataSection from "./components/AnalyticsDataSection";
import { AnalyticsFilters } from "./hooks/useAnalytics";
import { useSearchParams, useRouter } from "next/navigation";

// Helper to get auctionId from slotId
function getAuctionIdFromSlotId(
  slotId: string,
  auctions: { id: string; slotId?: string }[]
): string {
  const found = auctions.find((a) => a.slotId === slotId);
  return found ? found.id : "";
}

const EnhancedAnalyticsDashboard: React.FC = () => {
  const { currentTeamId, currentSocialAccountId } = useUserAccount();
  const searchParams = useSearchParams();
  const router = useRouter();
  const didInit = useRef(false);

  // Auctions state for slotId <-> auctionId mapping
  const [auctions, setAuctions] = useState<
    { id: string; title: string; slotId?: string }[]
  >([]);

  // Initialize filters from URL or context
  const [filters, setFilters] = useState<AnalyticsFilters>({
    platform: searchParams.get("platform") || "",
    socialAccount: searchParams.get("socialAccount") || "",
    team: searchParams.get("teamId") || "",
    scope: searchParams.get("scope") || "all",
    campaign: searchParams.get("campaign") || "",
    auction: "", // We'll set this below if slotId is present
    timeRange: searchParams.get("timeRange") || "1month",
    grouping: searchParams.get("grouping") || "daily",
  });

  // When auctions change or on mount, if slotId is present in URL, set filters.auction to the corresponding auction id
  useEffect(() => {
    const slotId = searchParams.get("slotId");
    if (slotId && auctions.length > 0) {
      const auctionId = getAuctionIdFromSlotId(slotId, auctions);
      if (auctionId && filters.auction !== auctionId) {
        setFilters((prev) => ({ ...prev, auction: auctionId }));
      }
    }
    // eslint-disable-next-line
  }, [auctions, searchParams]);

  // Set defaults from context if not in URL (only on first load)
  useEffect(() => {
    if (didInit.current) return;
    let changed = false;
    const newFilters = { ...filters };
    if (!searchParams.get("teamId") && currentTeamId && !filters.team) {
      newFilters.team = currentTeamId;
      changed = true;
    }
    if (
      !searchParams.get("socialAccount") &&
      currentSocialAccountId &&
      !filters.socialAccount
    ) {
      newFilters.socialAccount = currentSocialAccountId;
      changed = true;
    }
    if (changed) setFilters(newFilters);
    didInit.current = true;
    // eslint-disable-next-line
  }, [currentTeamId, currentSocialAccountId]);

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.platform) params.set("platform", filters.platform);
    if (filters.socialAccount)
      params.set("socialAccount", filters.socialAccount);
    if (filters.team) params.set("teamId", filters.team);
    if (filters.scope && filters.scope !== "all")
      params.set("scope", filters.scope);
    if (filters.campaign) params.set("campaign", filters.campaign);
    // For auctions, store slotId in the URL if available
    if (filters.auction && auctions.length > 0) {
      const slotId = auctions.find((a) => a.id === filters.auction)?.slotId;
      if (slotId) params.set("slotId", slotId);
    }
    if (filters.timeRange && filters.timeRange !== "1month")
      params.set("timeRange", filters.timeRange);
    if (filters.grouping && filters.grouping !== "daily")
      params.set("grouping", filters.grouping);
    router.replace(`?${params.toString()}`, { scroll: false });
  }, [filters, auctions, router]);

  // Pass auctions and setAuctions to FilterBar so it can update them
  return (
    <div className="min-h-screen">
      <FilterBar
        filters={filters}
        onFiltersChange={setFilters}
        auctions={auctions}
        setAuctions={setAuctions}
      />
      <AnalyticsDataSection filters={filters} />
    </div>
  );
};

export default EnhancedAnalyticsDashboard;
