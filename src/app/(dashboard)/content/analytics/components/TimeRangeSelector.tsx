// components/TimeRangeSelector.tsx
import React from "react";
import { TimeRange } from "../types/analytics";

interface TimeRangeSelectorProps {
  ranges: TimeRange[];
  onRangeChange: (range: string) => void;
  theme?: "light" | "dark";
}

const TimeRangeSelector: React.FC<TimeRangeSelectorProps> = ({
  ranges,
  onRangeChange,
  theme = "light",
}) => {
  return (
    <div
      className={
        theme === "dark"
          ? "flex space-x-1 bg-card rounded-lg p-1"
          : "flex space-x-1 bg-gray-100 rounded-lg p-1"
      }
    >
      {ranges.map((range) => (
        <button
          key={range.value}
          onClick={() => onRangeChange(range.value)}
          className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
            range.active
              ? theme === "dark"
                ? "bg-blue-500 text-white shadow-sm"
                : "bg-white text-gray-900 shadow-sm"
              : theme === "dark"
                ? "text-muted-foreground hover:text-foreground"
                : "text-gray-600 hover:text-gray-900"
          }`}
        >
          {range.label}
        </button>
      ))}
    </div>
  );
};

export default TimeRangeSelector;
