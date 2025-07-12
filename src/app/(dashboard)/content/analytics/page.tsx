"use client";

// Enhanced AnalyticsDashboard with loading states
import React, { useState } from "react";
import { useUserAccount } from "@/components/editor/context/account";
import FilterBar from "./components/FilterBar";
import AnalyticsDataSection from "./components/AnalyticsDataSection";
import { AnalyticsFilters } from "./hooks/useAnalytics";
import { Sun, Moon } from "lucide-react";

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
