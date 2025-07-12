import React from "react";
import {
  useAnalytics,
  AnalyticsFilters,
  getDaysForTimeRange,
  groupDataBy,
} from "../hooks/useAnalytics";
import AnalyticsOverviewComp from "./AnalyticsOverview";
import FollowersGraph from "./FollowersGraph";
import ImpressionsGraph from "./ImpressionsGraph";
import EngagementRateGraph from "./EngagementRateGraph";
import ProfileConversionRateGraph from "./ProfileConversionRateGraph";
import PostAnalyticsComp from "./PostAnalytics";
import LoadingSpinner from "./LoadingSpinner";
import ErrorMessage from "./ErrorMessage";
import {
  generateMockEngagementRateData,
  generateMockProfileConversionRateData,
} from "./AnalyticsDashboard";
import { useUserAccount } from "@/components/editor/context/account";

interface AnalyticsDataSectionProps {
  filters: AnalyticsFilters;
}

const AnalyticsDataSection: React.FC<AnalyticsDataSectionProps> = ({
  filters,
}) => {
  const { darkMode } = useUserAccount();
  const theme = darkMode ? "dark" : "light";
  const {
    loading,
    error,
    overviewData,
    postsData,
    followersData,
    impressionsData,
    refetch,
  } = useAnalytics(filters);

  const days = getDaysForTimeRange(filters.timeRange);
  const engagementRateData = groupDataBy(
    generateMockEngagementRateData(days),
    filters.grouping
  );
  const profileConversionRateData = groupDataBy(
    generateMockProfileConversionRateData(days),
    filters.grouping
  );
  const totalEngagementRate =
    engagementRateData[engagementRateData.length - 1]?.value || 0;
  const engagementRateChange =
    totalEngagementRate - engagementRateData[0]?.value;
  const totalProfileConversionRate =
    profileConversionRateData[profileConversionRateData.length - 1]?.value || 0;
  const profileConversionRateChange =
    totalProfileConversionRate - profileConversionRateData[0]?.value;

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <LoadingSpinner />
      </div>
    );
  }
  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ErrorMessage message={error} onRetry={refetch} />
      </div>
    );
  }
  return (
    <div
      className={
        theme === "dark"
          ? "max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-4 text-neutral-300"
          : "max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-4"
      }
    >
      <div className="mb-4">
        <h1
          className={
            theme === "dark"
              ? "text-2xl font-bold text-white"
              : "text-2xl font-bold text-gray-900"
          }
        >
          Analytics Dashboard
        </h1>
        <p className={theme === "dark" ? "text-neutral-400" : "text-gray-600"}>
          Monitor your social media performance
        </p>
      </div>
      {overviewData && (
        <AnalyticsOverviewComp data={overviewData} theme={theme} />
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 mb-2">
        <FollowersGraph
          data={followersData}
          totalFollowers={31740}
          followersChange={891}
          theme={theme}
        />
        <ImpressionsGraph
          data={impressionsData}
          totalImpressions={18106}
          impressionsChange={243}
          theme={theme}
        />
        <EngagementRateGraph
          data={engagementRateData}
          totalEngagementRate={totalEngagementRate}
          engagementRateChange={engagementRateChange}
          theme={theme}
        />
        <ProfileConversionRateGraph
          data={profileConversionRateData}
          totalConversionRate={totalProfileConversionRate}
          conversionRateChange={profileConversionRateChange}
          theme={theme}
        />
      </div>
      <PostAnalyticsComp posts={postsData} theme={theme} />
    </div>
  );
};

export default AnalyticsDataSection;
