// components/AnalyticsOverview.tsx
import React from "react";
import { AnalyticsOverview } from "../types/analytics";
import { FileText, Eye, MousePointerClick, Users } from "lucide-react";

interface AnalyticsOverviewProps {
  data: AnalyticsOverview;
  theme: "light" | "dark";
}

const AnalyticsOverviewComp: React.FC<AnalyticsOverviewProps> = ({
  data,
  theme,
}) => {
  const formatNumber = (num: number): string => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + "K";
    }
    return num.toString();
  };

  const formatChange = (change: number): string => {
    const sign = change >= 0 ? "+" : "";
    return `${sign}${change.toFixed(1)}%`;
  };

  const getChangeColor = (change: number): string => {
    return change >= 0 ? "text-green-500" : "text-red-500";
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <div
        className={`p-6 rounded-lg border ${theme === "dark" ? "border-border" : "border-gray-200"}`}
      >
        <div className="flex items-center justify-between mb-2">
          <h3
            className={
              theme === "dark"
                ? "text-sm font-medium text-muted-foreground"
                : "text-sm font-medium text-gray-600"
            }
          >
            Posts
          </h3>
          <div
            className={
              theme === "dark"
                ? "w-8 h-8 bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 rounded-full flex items-center justify-center"
                : "w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center"
            }
          >
            <FileText
              className={
                theme === "dark"
                  ? "w-4 h-4 text-blue-400"
                  : "w-4 h-4 text-blue-600"
              }
            />
          </div>
        </div>
        <div
          className={
            theme === "dark"
              ? "text-2xl font-bold text-foreground"
              : "text-2xl font-bold text-gray-900"
          }
        >
          {data.posts}
        </div>
        <div className={`text-sm ${getChangeColor(data.postsChange)}`}>
          {formatChange(data.postsChange)}
        </div>
      </div>

      <div
        className={`p-6 rounded-lg border ${theme === "dark" ? "border-border" : "border-gray-200"}`}
      >
        <div className="flex items-center justify-between mb-2">
          <h3
            className={
              theme === "dark"
                ? "text-sm font-medium text-muted-foreground"
                : "text-sm font-medium text-gray-600"
            }
          >
            Impressions
          </h3>
          <div
            className={
              theme === "dark"
                ? "w-8 h-8 bg-gradient-to-br from-purple-900 via-purple-800 to-purple-600 rounded-full flex items-center justify-center"
                : "w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center"
            }
          >
            <Eye
              className={
                theme === "dark"
                  ? "w-4 h-4 text-purple-400"
                  : "w-4 h-4 text-purple-600"
              }
            />
          </div>
        </div>
        <div
          className={
            theme === "dark"
              ? "text-2xl font-bold text-foreground"
              : "text-2xl font-bold text-gray-900"
          }
        >
          {formatNumber(data.impressions)}
        </div>
        <div className={`text-sm ${getChangeColor(data.impressionsChange)}`}>
          {formatChange(data.impressionsChange)}
        </div>
      </div>

      <div
        className={`p-6 rounded-lg border ${theme === "dark" ? "border-border" : "border-gray-200"}`}
      >
        <div className="flex items-center justify-between mb-2">
          <h3
            className={
              theme === "dark"
                ? "text-sm font-medium text-muted-foreground"
                : "text-sm font-medium text-gray-600"
            }
          >
            Profile Clicks
          </h3>
          <div
            className={
              theme === "dark"
                ? "w-8 h-8 bg-gradient-to-br from-green-900 via-green-800 to-green-600 rounded-full flex items-center justify-center"
                : "w-8 h-8 bg-green-100 rounded-full flex items-center justify-center"
            }
          >
            <MousePointerClick
              className={
                theme === "dark"
                  ? "w-4 h-4 text-green-400"
                  : "w-4 h-4 text-green-600"
              }
            />
          </div>
        </div>
        <div
          className={
            theme === "dark"
              ? "text-2xl font-bold text-foreground"
              : "text-2xl font-bold text-gray-900"
          }
        >
          {data.profileClicks}
        </div>
        <div className={`text-sm ${getChangeColor(data.profileClicksChange)}`}>
          {formatChange(data.profileClicksChange)}
        </div>
      </div>

      <div
        className={`p-6 rounded-lg border ${theme === "dark" ? "border-border" : "border-gray-200"}`}
      >
        <div className="flex items-center justify-between mb-2">
          <h3
            className={
              theme === "dark"
                ? "text-sm font-medium text-muted-foreground"
                : "text-sm font-medium text-gray-600"
            }
          >
            Followers
          </h3>
          <div
            className={
              theme === "dark"
                ? "w-8 h-8 bg-gradient-to-br from-orange-900 via-orange-800 to-orange-600 rounded-full flex items-center justify-center"
                : "w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center"
            }
          >
            <Users
              className={
                theme === "dark"
                  ? "w-4 h-4 text-orange-400"
                  : "w-4 h-4 text-orange-600"
              }
            />
          </div>
        </div>
        <div
          className={
            theme === "dark"
              ? "text-2xl font-bold text-foreground"
              : "text-2xl font-bold text-gray-900"
          }
        >
          {formatNumber(data.followers)}
        </div>
        <div className={`text-sm ${getChangeColor(data.followersChange)}`}>
          {formatChange(data.followersChange)}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsOverviewComp;
