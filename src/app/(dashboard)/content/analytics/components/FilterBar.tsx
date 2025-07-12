import React from "react";
import { useUserAccount } from "@/components/editor/context/account";
import TimeRangeSelector from "./TimeRangeSelector";
import { AnalyticsFilters } from "../hooks/useAnalytics";

interface FilterBarProps {
  filters: AnalyticsFilters;
  onFiltersChange: (filters: AnalyticsFilters) => void;
}

const platformOptions = [
  { value: "", label: "All Platforms" },
  { value: "twitter", label: "X" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
];
const socialAccountOptions = [
  { value: "", label: "All Accounts" },
  { value: "acc1", label: "John Doe (X)" },
  { value: "acc2", label: "Jane Smith (LinkedIn)" },
];
const teamOptions = [
  { value: "", label: "All Teams" },
  { value: "team1", label: "Marketing Team" },
  { value: "team2", label: "Dev Team" },
];
const scopeOptions = [
  { value: "all", label: "All Content" },
  { value: "campaign", label: "Campaigns" },
  { value: "auctions", label: "Auctions" },
];
const campaignOptions = [
  { value: "camp1", label: "Summer Campaign" },
  { value: "camp2", label: "Winter Campaign" },
];
const auctionOptions = [
  { value: "auc1", label: "Auction 1" },
  { value: "auc2", label: "Auction 2" },
];

const timeRanges = [
  { label: "7 days", value: "7days" },
  { label: "14 days", value: "14days" },
  { label: "1 month", value: "1month" },
  { label: "3 months", value: "3months" },
  { label: "6 months", value: "6months" },
  { label: "1 year", value: "1year" },
];

const FilterBar: React.FC<FilterBarProps> = ({ filters, onFiltersChange }) => {
  const { darkMode } = useUserAccount();
  const theme = darkMode ? "dark" : "light";
  const handleChange = (key: keyof AnalyticsFilters, value: string) => {
    onFiltersChange({ ...filters, [key]: value });
  };
  return (
    <div
      className={`sticky top-0 z-30 w-full mb-8 left-0 right-0 ${theme === "dark" ? "bg-black/90 backdrop-blur supports-[backdrop-filter]:bg-black/80 border-b border-neutral-800" : "bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80 shadow"}`}
      style={{ position: "sticky", left: 0, right: 0 }}
    >
      <div className="max-w-7xl mx-auto px-8">
        <div
          className={
            theme === "dark"
              ? "bg-black px-0 p-6 flex flex-wrap gap-4 items-end mb-0 w-full relative rounded-xl mx-0"
              : "bg-white px-0 p-6 flex flex-wrap gap-4 items-end mb-0 w-full relative rounded-xl mx-0"
          }
        >
          <div>
            <label
              className={
                theme === "dark"
                  ? "block text-sm font-medium text-neutral-300 mb-1"
                  : "block text-sm font-medium text-gray-700 mb-1"
              }
            >
              Platform
            </label>
            <select
              value={filters.platform}
              onChange={(e) => handleChange("platform", e.target.value)}
              className={
                theme === "dark"
                  ? "w-48 px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  : "w-48 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              }
            >
              {platformOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className={
                theme === "dark"
                  ? "block text-sm font-medium text-neutral-300 mb-1"
                  : "block text-sm font-medium text-gray-700 mb-1"
              }
            >
              Social Account
            </label>
            <select
              value={filters.socialAccount}
              onChange={(e) => handleChange("socialAccount", e.target.value)}
              className={
                theme === "dark"
                  ? "w-48 px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  : "w-48 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              }
            >
              {socialAccountOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className={
                theme === "dark"
                  ? "block text-sm font-medium text-neutral-300 mb-1"
                  : "block text-sm font-medium text-gray-700 mb-1"
              }
            >
              Team Context
            </label>
            <select
              value={filters.team}
              onChange={(e) => handleChange("team", e.target.value)}
              className={
                theme === "dark"
                  ? "w-48 px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  : "w-48 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              }
            >
              {teamOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className={
                theme === "dark"
                  ? "block text-sm font-medium text-neutral-300 mb-1"
                  : "block text-sm font-medium text-gray-700 mb-1"
              }
            >
              Content Scope
            </label>
            <select
              value={filters.scope}
              onChange={(e) => handleChange("scope", e.target.value)}
              className={
                theme === "dark"
                  ? "w-48 px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  : "w-48 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              }
            >
              {scopeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {filters.scope === "campaign" && (
            <div>
              <label
                className={
                  theme === "dark"
                    ? "block text-sm font-medium text-neutral-300 mb-1"
                    : "block text-sm font-medium text-gray-700 mb-1"
                }
              >
                Campaign
              </label>
              <select
                value={filters.campaign}
                onChange={(e) => handleChange("campaign", e.target.value)}
                className={
                  theme === "dark"
                    ? "w-48 px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    : "w-48 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                }
              >
                <option value="">All Campaigns</option>
                {campaignOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          {filters.scope === "auctions" && (
            <div>
              <label
                className={
                  theme === "dark"
                    ? "block text-sm font-medium text-neutral-300 mb-1"
                    : "block text-sm font-medium text-gray-700 mb-1"
                }
              >
                Auction
              </label>
              <select
                value={filters.auction}
                onChange={(e) => handleChange("auction", e.target.value)}
                className={
                  theme === "dark"
                    ? "w-48 px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    : "w-48 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                }
              >
                <option value="">All Auctions</option>
                {auctionOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between py-2 w-full">
          <div className="flex flex-wrap gap-2 items-center max-w-[33%]">
            <span
              className={
                theme === "dark"
                  ? "text-sm text-neutral-400"
                  : "text-sm text-gray-500"
              }
            >
              Active filters:
            </span>
            {filters.platform && (
              <span
                className={
                  theme === "dark"
                    ? "relative group px-2 py-1 bg-purple-900/40 text-purple-300 rounded flex items-center gap-1 text-xs"
                    : "relative group px-2 py-1 bg-purple-100 text-purple-700 rounded flex items-center gap-1 text-xs"
                }
              >
                {platformOptions.find((opt) => opt.value === filters.platform)
                  ?.label || filters.platform}
                <button
                  className="ml-1 opacity-60 hover:opacity-100 text-purple-700 focus:outline-none"
                  onClick={() => handleChange("platform", "")}
                  title="Remove platform filter"
                  tabIndex={-1}
                  type="button"
                >
                  ×
                </button>
              </span>
            )}
            {filters.socialAccount && (
              <span
                className={
                  theme === "dark"
                    ? "relative group px-2 py-1 bg-blue-900/40 text-blue-300 rounded flex items-center gap-1 text-xs"
                    : "relative group px-2 py-1 bg-blue-100 text-blue-700 rounded flex items-center gap-1 text-xs"
                }
              >
                {socialAccountOptions.find(
                  (opt) => opt.value === filters.socialAccount
                )?.label || filters.socialAccount}
                <button
                  className="ml-1 opacity-60 hover:opacity-100 text-blue-700 focus:outline-none"
                  onClick={() => handleChange("socialAccount", "")}
                  title="Remove social account filter"
                  tabIndex={-1}
                  type="button"
                >
                  ×
                </button>
              </span>
            )}
            {filters.team && (
              <span
                className={
                  theme === "dark"
                    ? "relative group px-2 py-1 bg-orange-900/40 text-orange-300 rounded flex items-center gap-1 text-xs"
                    : "relative group px-2 py-1 bg-orange-100 text-orange-700 rounded flex items-center gap-1 text-xs"
                }
              >
                {teamOptions.find((opt) => opt.value === filters.team)?.label ||
                  filters.team}
                <button
                  className="ml-1 opacity-60 hover:opacity-100 text-orange-700 focus:outline-none"
                  onClick={() => handleChange("team", "")}
                  title="Remove team filter"
                  tabIndex={-1}
                  type="button"
                >
                  ×
                </button>
              </span>
            )}
            {filters.scope !== "all" && (
              <span
                className={
                  theme === "dark"
                    ? "relative group px-2 py-1 bg-cyan-900/40 text-cyan-300 rounded flex items-center gap-1 text-xs"
                    : "relative group px-2 py-1 bg-cyan-100 text-cyan-700 rounded flex items-center gap-1 text-xs"
                }
              >
                {scopeOptions.find((opt) => opt.value === filters.scope)
                  ?.label || filters.scope}
                <button
                  className="ml-1 opacity-60 hover:opacity-100 text-cyan-700 focus:outline-none"
                  onClick={() => handleChange("scope", "all")}
                  title="Remove content scope filter"
                  tabIndex={-1}
                  type="button"
                >
                  ×
                </button>
              </span>
            )}
            {filters.scope === "campaign" && !!filters.campaign && (
              <span
                className={
                  theme === "dark"
                    ? "relative group px-2 py-1 bg-green-900/40 text-green-300 rounded flex items-center gap-1 text-xs"
                    : "relative group px-2 py-1 bg-green-100 text-green-700 rounded flex items-center gap-1 text-xs"
                }
              >
                {campaignOptions.find((opt) => opt.value === filters.campaign)
                  ?.label || filters.campaign}
                <button
                  className="ml-1 opacity-60 hover:opacity-100 text-green-700 focus:outline-none"
                  onClick={() => handleChange("campaign", "")}
                  title="Remove campaign filter"
                  tabIndex={-1}
                  type="button"
                >
                  ×
                </button>
              </span>
            )}
            {filters.scope === "auctions" && !!filters.auction && (
              <span
                className={
                  theme === "dark"
                    ? "relative group px-2 py-1 bg-yellow-900/40 text-yellow-300 rounded flex items-center gap-1 text-xs"
                    : "relative group px-2 py-1 bg-yellow-100 text-yellow-700 rounded flex items-center gap-1 text-xs"
                }
              >
                {auctionOptions.find((opt) => opt.value === filters.auction)
                  ?.label || filters.auction}
                <button
                  className="ml-1 opacity-60 hover:opacity-100 text-yellow-700 focus:outline-none"
                  onClick={() => handleChange("auction", "")}
                  title="Remove auction filter"
                  tabIndex={-1}
                  type="button"
                >
                  ×
                </button>
              </span>
            )}
            <button
              onClick={() =>
                onFiltersChange({
                  ...filters,
                  platform: "",
                  socialAccount: "",
                  team: "",
                  scope: "all",
                  campaign: "",
                  auction: "",
                })
              }
              className={
                theme === "dark"
                  ? "text-xs text-neutral-400 hover:text-white underline ml-2"
                  : "text-xs text-gray-500 hover:text-gray-900 underline ml-2"
              }
              type="button"
            >
              Clear all
            </button>
          </div>
          <div className="flex items-center gap-4 ml-auto">
            <TimeRangeSelector
              ranges={timeRanges.map((range) => ({
                ...range,
                active: range.value === filters.timeRange,
              }))}
              onRangeChange={(val) => handleChange("timeRange", val)}
              theme={theme}
            />
            <div>
              <select
                value={filters.grouping}
                onChange={(e) => handleChange("grouping", e.target.value)}
                className={
                  theme === "dark"
                    ? "px-3 py-1 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    : "px-3 py-1 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                }
              >
                <option value="" disabled className="text-gray-400">
                  Grouping
                </option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FilterBar;
