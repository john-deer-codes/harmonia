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

  // Remove all mock engagement/conversion rate data
  const engagementRateData: any[] = [];
  const profileConversionRateData: any[] = [];
  const totalEngagementRate = 0;
  const engagementRateChange = 0;
  const totalProfileConversionRate = 0;
  const profileConversionRateChange = 0;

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
  if (!postsData || postsData.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <div
          className={theme === "dark" ? "text-muted-foreground" : "text-gray-500"}
        >
          <p className="text-lg font-medium mb-2">No analytics data yet</p>
          <p className="text-base">
            When you have analytics activity, it will appear here.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div
      className={
        theme === "dark"
          ? "max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-4 text-muted-foreground"
          : "max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-4"
      }
    >
      <div className="mb-4">
        <h1
          className={
            theme === "dark"
              ? "text-2xl font-bold text-foreground"
              : "text-2xl font-bold text-gray-900"
          }
        >
          Analytics Dashboard
        </h1>
        <p className={theme === "dark" ? "text-muted-foreground" : "text-gray-600"}>
          Monitor your social media performance
        </p>
      </div>
      {overviewData && (
        <AnalyticsOverviewComp data={overviewData} theme={theme} />
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 mb-2">
        <FollowersGraph
          data={followersData}
          totalFollowers={overviewData?.followers || 0}
          followersChange={overviewData?.followersChange || 0}
          theme={theme}
        />
        <ImpressionsGraph
          data={impressionsData}
          totalImpressions={overviewData?.impressions || 0}
          impressionsChange={overviewData?.impressionsChange || 0}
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
