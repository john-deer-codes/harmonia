"use client";

// Enhanced AnalyticsDashboard with loading states
import React, { useState } from "react";

import { Sun, Moon } from "lucide-react";
import { useUserAccount } from "@/components/editor/context/account";
import AnalyticsDataSection from "../content/analytics/components/AnalyticsDataSection";
import FilterBar from "../content/analytics/components/FilterBar";
import { AnalyticsFilters } from "../content/analytics/hooks/useAnalytics";

const EnhancedAnalyticsDashboard: React.FC = () => {
  const [filters, setFilters] = useState<AnalyticsFilters>({
    platform: "",
    socialAccount: "",
    team: "",
    scope: "all",
    campaign: "",
    auction: "",
    timeRange: "1month",
    grouping: "daily",
  });
  const { darkMode } = useUserAccount();

  return (
    <div className="min-h-screen">
      <FilterBar filters={filters} onFiltersChange={setFilters} />
      <AnalyticsDataSection filters={filters} />
    </div>
  );
};

export default EnhancedAnalyticsDashboard;
