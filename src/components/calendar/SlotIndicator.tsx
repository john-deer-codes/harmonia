// /components/calendar/SlotIndicator.tsx
import React from "react";
import { Clock, Tag } from "lucide-react";
import { SlotWithTag } from "./hooks/useCalendarSlots";

interface SlotIndicatorProps {
  slots: SlotWithTag[];
  date: Date;
  className?: string;
  showTime?: boolean;
  compact?: boolean;
}

export const SlotIndicator: React.FC<SlotIndicatorProps> = ({
  slots,
  date,
  className = "",
  showTime = true,
  compact = false,
}) => {
  if (slots.length === 0) {
    return null;
  }

  if (compact) {
    // Compact view for month view - just show colored dots
    return (
      <div className={`flex flex-wrap gap-1 ${className}`}>
        {slots.slice(0, 3).map((slot, index) => (
          <div
            key={slot.id}
            className="w-2 h-2 rounded-full"
            style={{
              backgroundColor: slot.tagInfo?.color || "#6B7280",
            }}
            title={`${slot.startTime}${slot.tagInfo ? ` - ${slot.tagInfo.name}` : ""}`}
          />
        ))}
        {slots.length > 3 && (
          <div
            className="w-2 h-2 rounded-full bg-neutral-400"
            title={`+${slots.length - 3} more slots`}
          />
        )}
      </div>
    );
  }

  // Full view for week view
  return (
    <div className={`space-y-1 ${className}`}>
      {slots.map((slot) => (
        <div
          key={slot.id}
          className={`
            flex items-center gap-2 p-2 rounded-md border border-dashed
            ${
              slot.tagInfo
                ? "border-opacity-40 bg-opacity-10"
                : "border-neutral-600 bg-neutral-800/30"
            }
          `}
          style={{
            borderColor: slot.tagInfo?.color || "#6B7280",
            backgroundColor: slot.tagInfo?.color
              ? `${slot.tagInfo.color}20`
              : undefined,
          }}
        >
          {/* Time */}
          {showTime && (
            <div className="flex items-center gap-1 text-xs text-neutral-400">
              <Clock className="w-3 h-3" />
              <span className="font-mono">{slot.startTime}</span>
            </div>
          )}

          {/* Tag info */}
          {slot.tagInfo ? (
            <div
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-full"
              style={{
                backgroundColor: `${slot.tagInfo.color}40`,
                color: slot.tagInfo.color,
              }}
            >
              <div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: slot.tagInfo.color }}
              />
              <span className="truncate max-w-20">{slot.tagInfo.name}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-xs text-neutral-500">
              <Tag className="w-3 h-3" />
              <span>Open slot</span>
            </div>
          )}

          {/* One-off indicator */}
          {!slot.isRecurring && (
            <div className="text-xs text-green-400 bg-green-900/30 px-1 py-0.5 rounded">
              One-off
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default SlotIndicator;
