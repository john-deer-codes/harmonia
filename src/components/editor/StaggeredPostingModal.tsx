import { Edit3, CalendarIcon } from "lucide-react";
import React, { useState, useEffect } from "react";
import { format, isAfter, isBefore } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Staggered Posting Configuration Modal
interface StaggeredPostingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnable: (settings: {
    enabled: boolean;
    intervalType: "minutes" | "hours" | "days";
    intervalValue: number;
    randomizeOffset: boolean;
    maxOffset: number;
    startImmediately?: boolean;
  }) => void;
  scheduledTime?: Date; // The scheduled time for the original post
  currentSettings?: {
    enabled: boolean;
    intervalType: "minutes" | "hours" | "days";
    intervalValue: number;
    randomizeOffset: boolean;
    maxOffset: number;
    startImmediately?: boolean;
  } | null; // Current settings from draft metadata
  currentDraft?: any; // Current draft to save changes immediately
  saveContent?: (content: any, immediate?: boolean) => Promise<void>; // Save function for immediate persistence
  onDraftUpdate?: (updatedDraft: any) => void; // Callback to update parent's draft state
}

const StaggeredPostingModal: React.FC<StaggeredPostingModalProps> = ({
  isOpen,
  onClose,
  onEnable,
  scheduledTime,
  currentSettings,
  currentDraft,
  saveContent,
  onDraftUpdate,
}) => {
  const [offsetType, setOffsetType] = useState<"minutes" | "hours" | "days">(
    "minutes"
  );
  const [offsetValue, setOffsetValue] = useState(5);
  const [naturalPosting, setNaturalPosting] = useState(true);
  const [maxOffset, setMaxOffset] = useState(30);
  const [showOffsetEdit, setShowOffsetEdit] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Track default settings for change detection
  const [defaultSettings, setDefaultSettings] = useState({
    offsetType: "minutes" as "minutes" | "hours" | "days",
    offsetValue: 5,
    naturalPosting: true,
    maxOffset: 30,
  });

  // Consolidated initialization logic - handles both saved settings and defaults
  useEffect(() => {
    if (!isOpen) {
      setIsInitialized(false);
      return;
    }

    if (isInitialized) return; // Prevent re-initialization

    console.log(
      "StaggeredPosting: Initializing with settings:",
      currentSettings
    );

    if (currentSettings) {
      // Restore from currentSettings (draft metadata)
      const restoredOffsetType = currentSettings.intervalType || "minutes";
      const restoredOffsetValue = currentSettings.intervalValue || 5;
      const restoredNaturalPosting = currentSettings.randomizeOffset !== false;
      const restoredMaxOffset = currentSettings.maxOffset || 30;

      console.log("StaggeredPosting: Restoring saved settings");
      setOffsetType(restoredOffsetType);
      setOffsetValue(restoredOffsetValue);
      setNaturalPosting(restoredNaturalPosting);
      setMaxOffset(restoredMaxOffset);

      // Set these as the defaults for change detection
      setDefaultSettings({
        offsetType: restoredOffsetType,
        offsetValue: restoredOffsetValue,
        naturalPosting: restoredNaturalPosting,
        maxOffset: restoredMaxOffset,
      });
    } else {
      // Use defaults if no current settings
      console.log("StaggeredPosting: No saved settings, using defaults");
      const defaultValues = {
        offsetType: "minutes" as "minutes" | "hours" | "days",
        offsetValue: 5,
        naturalPosting: true,
        maxOffset: 30,
      };

      setOffsetType(defaultValues.offsetType);
      setOffsetValue(defaultValues.offsetValue);
      setNaturalPosting(defaultValues.naturalPosting);
      setMaxOffset(defaultValues.maxOffset);

      setDefaultSettings(defaultValues);
    }

    setIsInitialized(true);
  }, [isOpen, currentSettings, isInitialized]);

  // Check if current settings are different from defaults
  const hasChangesFromDefaults = () => {
    return (
      offsetType !== defaultSettings.offsetType ||
      offsetValue !== defaultSettings.offsetValue ||
      naturalPosting !== defaultSettings.naturalPosting ||
      maxOffset !== defaultSettings.maxOffset
    );
  };

  const handleCancel = () => {
    setShowOffsetEdit(false);
    onClose();
  };

  const handleEnable = () => {
    const settings = {
      enabled: true,
      intervalType: offsetType,
      intervalValue: offsetValue,
      randomizeOffset: naturalPosting,
      maxOffset: maxOffset,
      startImmediately: false,
    };

    // Save settings to draft if available
    if (currentDraft && saveContent) {
      const updatedDraft = {
        ...currentDraft,
        metadata: {
          ...currentDraft.metadata,
          staggerSettings: settings,
        },
      };

      saveContent(updatedDraft, false).then(() => {
        // Notify parent of the updated draft state
        if (onDraftUpdate) {
          onDraftUpdate(updatedDraft);
        }
      });
    }

    onEnable(settings);
    onClose();
  };

  const handleResetDefaults = () => {
    setOffsetType("minutes");
    setOffsetValue(5);
    setNaturalPosting(true);
    setMaxOffset(30);
    setShowOffsetEdit(false);

    // Update default settings to current values
    setDefaultSettings({
      offsetType: "minutes",
      offsetValue: 5,
      naturalPosting: true,
      maxOffset: 30,
    });
  };

  const getOffsetOptions = () => {
    switch (offsetType) {
      case "minutes":
        return Array.from({ length: 13 }, (_, i) => i * 5); // 0, 5, 10, 15, ..., 60
      case "hours":
        return Array.from({ length: 25 }, (_, i) => i); // 0, 1, 2, 3, ..., 24
      case "days":
        return Array.from({ length: 8 }, (_, i) => i); // 0, 1, 2, 3, ..., 7
      default:
        return [0, 5];
    }
  };

  const getMaxOffsetOptions = () => {
    switch (offsetType) {
      case "minutes":
        return [15, 30, 60, 120]; // seconds
      case "hours":
        return [5, 15, 30, 60]; // minutes
      case "days":
        return [1, 2, 4, 8]; // hours
      default:
        return [15, 30, 60, 120];
    }
  };

  const getOffsetUnit = () => {
    switch (offsetType) {
      case "minutes":
        return "seconds";
      case "hours":
        return "minutes";
      case "days":
        return "hours";
      default:
        return "seconds";
    }
  };

  // Update maxOffset when offsetType changes
  React.useEffect(() => {
    if (!isInitialized) return; // Don't run during initialization

    const defaultMaxOffsets = {
      minutes: 30,
      hours: 15,
      days: 2,
    };
    setMaxOffset(defaultMaxOffsets[offsetType]);
  }, [offsetType, isInitialized]);

  // Close edit mode when natural posting is disabled
  React.useEffect(() => {
    if (!naturalPosting) {
      setShowOffsetEdit(false);
    }
  }, [naturalPosting]);

  const getPreviewText = () => {
    const unit =
      offsetType === "minutes" ? "min" : offsetType === "hours" ? "hr" : "day";
    const plural = offsetValue > 1 && offsetType !== "minutes" ? "s" : "";
    return `Posts will be published randomly between 0-${offsetValue} ${unit}${plural} after scheduled time`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleCancel}>
      <DialogContent
        className="sm:max-w-lg rounded-xl border border-border bg-gradient-to-b from-card to-background shadow-2xl p-0 overflow-hidden max-h-[80vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
        style={{ boxShadow: "0 8px 32px 0 rgba(0,0,0,0.35)" }}
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-foreground p-4">
            Staggered Posting
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="space-y-6">
            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-lg font-medium text-foreground">
                Natural Posting Times
              </h3>
              <p className="text-foreground leading-relaxed">
                Make your scheduled posts appear more natural and organic by
                publishing them with a random offset between 0 and your selected
                time range after the scheduled time.
              </p>

              <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-3 mt-3">
                <p className="text-blue-300 text-sm">
                  <strong>Thread posting:</strong> When posting a thread, each
                  post will get a random offset from the previous post's actual
                  publish time.
                </p>
                <p className="text-blue-200 text-xs mt-2 opacity-80">
                  {(() => {
                    const baseTime = scheduledTime || new Date();
                    const post1Time = new Date(baseTime);

                    // Apply the actual selected offset
                    if (offsetType === "minutes") {
                      post1Time.setMinutes(
                        post1Time.getMinutes() + offsetValue
                      );
                    } else if (offsetType === "hours") {
                      post1Time.setHours(post1Time.getHours() + offsetValue);
                    } else {
                      post1Time.setDate(post1Time.getDate() + offsetValue);
                    }

                    const unit =
                      offsetType === "minutes"
                        ? "min"
                        : offsetType === "hours"
                          ? "hr"
                          : "day";
                    const unitPlural = offsetValue !== 1 ? "s" : "";

                    return (
                      <>
                        Example: Post 1 at {format(baseTime, "h:mm a")} +{" "}
                        {offsetValue} {unit}
                        {unitPlural} = {format(post1Time, "h:mm a")}, then Post
                        2 waits until {format(post1Time, "h:mm a")} + random
                        offset.
                      </>
                    );
                  })()}
                </p>
              </div>
            </div>

            {/* Offset Configuration */}
            <div className="space-y-4">
              <h4 className="text-foreground font-medium">Publishing Offset</h4>

              <div className="grid grid-cols-2 gap-4">
                {/* Offset Type Dropdown */}
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">Time Unit</label>
                  <select
                    value={offsetType}
                    onChange={(e) => {
                      setOffsetType(
                        e.target.value as "minutes" | "hours" | "days"
                      );
                      setOffsetValue(5);
                    }}
                    className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>

                {/* Offset Value Dropdown */}
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">Amount</label>
                  <select
                    value={offsetValue}
                    onChange={(e) => setOffsetValue(Number(e.target.value))}
                    className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {getOffsetOptions().map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Natural Posting Toggle */}
              <div className="space-y-3">
                <h4 className="text-foreground font-medium">Natural Posting</h4>
                <div className="flex items-center justify-between p-4 bg-card/50 border border-border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="natural-posting"
                          className="text-sm font-medium text-foreground cursor-pointer"
                        >
                          Randomize timing
                        </label>
                        <div className="relative">
                          <input
                            type="checkbox"
                            id="natural-posting"
                            className="sr-only"
                            checked={naturalPosting}
                            onChange={(e) => {
                              setNaturalPosting(e.target.checked);
                            }}
                          />
                          <div
                            className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out cursor-pointer border ${
                              naturalPosting
                                ? "bg-blue-500 border-blue-400"
                                : "bg-muted border-border"
                            }`}
                            onClick={() => setNaturalPosting(!naturalPosting)}
                          >
                            <div
                              className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                naturalPosting
                                  ? "translate-x-6"
                                  : "translate-x-1"
                              } translate-y-1`}
                            ></div>
                          </div>
                        </div>
                      </div>

                      {naturalPosting && (
                        <button
                          onClick={() => setShowOffsetEdit(!showOffsetEdit)}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                          title="Edit offset settings"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Add random variation to make posting times appear more
                      natural
                    </p>
                  </div>
                </div>

                {naturalPosting && showOffsetEdit && (
                  <div className="grid grid-cols-2 gap-4 pl-4 border-l-2 border-blue-500/30">
                    <div className="space-y-2">
                      <label className="text-sm text-muted-foreground">
                        Max random offset
                      </label>
                      <select
                        value={maxOffset}
                        onChange={(e) => setMaxOffset(Number(e.target.value))}
                        className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {getMaxOffsetOptions().map((value) => (
                          <option key={value} value={value}>
                            ±{value} {getOffsetUnit()}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm text-muted-foreground">
                        Example timing
                      </label>
                      <div className="bg-muted border border-border rounded-lg px-3 py-2 text-foreground text-sm">
                        Every {offsetValue} {offsetType} ±{maxOffset}{" "}
                        {getOffsetUnit()}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Preview */}
              <div className="bg-card/50 border border-border rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <CalendarIcon className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-foreground font-medium">Preview</p>
                    <p className="text-muted-foreground text-sm">
                      Posts will be published {offsetValue} {offsetType} after
                      scheduled time
                      {naturalPosting &&
                        ` (±${maxOffset} ${getOffsetUnit()} random variation)`}
                      .
                    </p>
                    {(() => {
                      const baseTime = scheduledTime || new Date();
                      const firstPostTime = new Date(baseTime);
                      const secondPostTime = new Date(baseTime);

                      if (offsetType === "minutes") {
                        secondPostTime.setMinutes(
                          secondPostTime.getMinutes() + offsetValue
                        );
                      } else if (offsetType === "hours") {
                        secondPostTime.setHours(
                          secondPostTime.getHours() + offsetValue
                        );
                      } else {
                        secondPostTime.setDate(
                          secondPostTime.getDate() + offsetValue
                        );
                      }

                      return (
                        <div className="mt-2 text-xs text-muted-foreground space-y-1">
                          <div>Post 1: {format(firstPostTime, "h:mm a")}</div>
                          <div>Post 2: {format(secondPostTime, "h:mm a")}</div>
                          {!scheduledTime && (
                            <div className="italic">
                              (example based on current time)
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Example Timeline */}
              <div className="bg-card/30 border border-border rounded-lg p-4">
                <h5 className="text-foreground font-medium mb-3">
                  Example Timeline
                </h5>
                <div className="space-y-3 text-sm">
                  {(() => {
                    const baseTime = scheduledTime || new Date();
                    const endTime = new Date(baseTime);

                    // Calculate end time based on interval
                    if (offsetType === "minutes") {
                      endTime.setMinutes(endTime.getMinutes() + offsetValue);
                    } else if (offsetType === "hours") {
                      endTime.setHours(endTime.getHours() + offsetValue);
                    } else {
                      endTime.setDate(endTime.getDate() + offsetValue);
                    }

                    const formatTime = (date: Date) =>
                      format(date, "MMM d, h:mm a");

                    return (
                      <>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            Scheduled for:
                          </span>
                          <span className="text-foreground font-mono">
                            {formatTime(baseTime)}
                            {!scheduledTime && (
                              <span className="text-muted-foreground text-xs ml-1">
                                (if published now)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            Posts will publish up to:
                          </span>
                          <span className="text-green-400 font-mono">
                            {formatTime(endTime)}
                            {naturalPosting && (
                              <span className="text-muted-foreground text-xs ml-1">
                                (±{maxOffset} {getOffsetUnit()})
                              </span>
                            )}
                          </span>
                        </div>
                        {naturalPosting && (
                          <div className="flex justify-between border-t border-border pt-2">
                            <span className="text-muted-foreground">
                              Natural variation range:
                            </span>
                            <span className="text-blue-400 font-mono text-xs">
                              Random ±{maxOffset} {getOffsetUnit()} per post
                            </span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-border bg-background">
          <button
            onClick={handleResetDefaults}
            className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
          >
            Reset to defaults
          </button>
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              onClick={handleEnable}
              className="px-6 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors shadow-md hover:shadow-lg"
            >
              {currentSettings?.enabled || hasChangesFromDefaults()
                ? "Save staggered settings"
                : "Enable staggered posting"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StaggeredPostingModal;
